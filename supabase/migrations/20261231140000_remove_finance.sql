-- 재무국 업무 기능 삭제. 재무 양식·문서와 거기에 딸린 업무가 모두 지워지고 되돌릴 수 없다.
-- 저장소 파일은 SQL로 지울 수 없어 finance-files 버킷은 대시보드에서 따로 지운다. 정책이 없으면 앱에서는 읽지 못한다.
drop policy "finance files: finance members upload" on storage.objects;
drop policy "finance files: viewers read" on storage.objects;
drop policy "finance files: managers delete prior versions" on storage.objects;
drop policy "finance files: managers find deleted items" on storage.objects;
drop policy "finance files: managers purge deleted items" on storage.objects;
drop policy "finance files: current executives read previous term forms" on storage.objects;
drop trigger finance_file_delete_version on storage.objects;
drop trigger finance_file_purge_done on storage.objects;
drop trigger tasks_remember_finance_assignee on public.tasks;
drop trigger finance_protect_review_version on public.tasks;

-- 문서에 딸린 업무는 문서를 지울 때처럼 함께 지운다. 남기면 민감 문서의 업무가 다른 사람에게 보인다
create temp table finance_tasks on commit drop as
  select task_id from public.finance_docs where task_id is not null;

-- 업무 보기·삭제·검토 알림에서 재무 문서 예외를 뺀다
create or replace function private.can_view_task_values(p_task_id uuid, p_term_id uuid, p_department_id uuid, p_creator_id uuid, p_assignee_id uuid, p_manager_id uuid, p_visibility public.visibility_mode)
returns boolean language sql stable security definer set search_path = '' as $$
  select exists (
    select 1
    from private.current_membership(p_term_id) cm
    where cm.role = 'EXECUTIVE'
      or (select auth.uid()) in (p_creator_id, p_assignee_id, p_manager_id)
      or private.is_task_assignee(p_task_id, (select auth.uid()))
      or (p_visibility = 'DEFAULT' and cm.department_id = p_department_id)
      or exists (
        select 1 from public.task_access_rules r
        where r.task_id = p_task_id
          and (
            (r.subject_type = 'USER' and r.user_id = (select auth.uid()))
            or (r.subject_type = 'DEPARTMENT' and r.department_id = cm.department_id)
            or (r.subject_type = 'ROLE_GROUP' and (
              r.role_group = 'ALL_COUNCIL'
              or (r.role_group = 'DIRECTORS' and cm.role in ('DIRECTOR', 'EXECUTIVE'))
              or (r.role_group = 'EXECUTIVES' and cm.role = 'EXECUTIVE')
            ))
          )
      )
  )
$$;

create or replace function public.delete_task(p_task_id uuid)
returns void language plpgsql security definer set search_path = '' as $$
declare
  v_task public.tasks%rowtype;
begin
  v_task := private.lock_visible_task(p_task_id);
  if not private.can_manage_task(v_task) then
    raise exception '이 업무를 지울 권한이 없습니다.' using errcode = '42501';
  end if;
  delete from public.tasks where id = p_task_id;
  perform private.log_activity(v_task.term_id, 'TASK', v_task.id, 'DELETE',
    jsonb_build_object('title', v_task.title), null);
end;
$$;

create or replace function private.notify_task_review()
returns trigger language plpgsql security definer set search_path = '' as $$
declare
  v_ids uuid[];
begin
  select array_agg(m.user_id) into v_ids
  from public.memberships m
  where m.term_id = new.term_id and m.is_active
    and m.user_id is distinct from (select auth.uid())
    and (m.user_id = new.manager_id
      or (m.role = 'DIRECTOR' and new.visibility_mode = 'DEFAULT' and m.department_id = new.department_id));
  if v_ids is null then
    select array_agg(m.user_id) into v_ids
    from public.memberships m
    where m.term_id = new.term_id and m.is_active and m.role = 'EXECUTIVE'
      and m.user_id is distinct from (select auth.uid());
  end if;
  insert into public.notifications (user_id, kind, task_id)
  select distinct u, 'TASK_REVIEW', new.id
  from unnest(v_ids) u;
  return null;
end;
$$;

-- 이전 기수 불러오기에서 재무 양식과 재무 담당 표시를 뺀다
CREATE OR REPLACE FUNCTION public.previous_term_summary()
 RETURNS jsonb
 LANGUAGE plpgsql
 STABLE SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare
  v_from uuid := private.previous_term_id();
begin
  if not private.is_executive(private.active_term_id()) then
    raise exception '현재 기수 회장단만 볼 수 있습니다.' using errcode = '42501';
  end if;
  if v_from is null then
    return null;
  end if;
  return jsonb_build_object(
    'name', (select name from public.terms where id = v_from),
    'departments', (select count(*) from public.departments where term_id = v_from),
    'positions', (select count(*) from public.positions where term_id = v_from),
    'meeting_templates', (select count(*) from public.meeting_templates where term_id = v_from),
    'guides', (select count(*) from public.meeting_minutes
      where term_id = v_from and kind = 'PAGE' and (guide_department_id is not null or is_council_guide))
  );
end;
$function$;

CREATE OR REPLACE FUNCTION public.import_previous_term(p_parts text[])
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare
  v_from uuid := private.require_import_source();
  v_to uuid := private.active_term_id();
  v_user uuid := (select auth.uid());
  v_counts jsonb := '{}';
  v_n integer;
begin
  if 'org' = any (p_parts) then
    insert into public.departments (term_id, name, sort_order, is_active, lineage_id)
    select v_to, d.name, d.sort_order, d.is_active, d.lineage_id
    from public.departments d
    where d.term_id = v_from
      and not exists (select 1 from public.departments n where n.term_id = v_to and (n.name = d.name or n.lineage_id = d.lineage_id));
    get diagnostics v_n = row_count;
    v_counts := v_counts || jsonb_build_object('departments', v_n);
    -- 넘기면서 담당 국이 비워진 건의는 이제 생긴 같은 이름 국으로 다시 잇는다
    update public.suggestions s
      set assigned_department_id = n.id, previous_department_name = null
    from public.departments n
    where s.term_id = v_to and s.assigned_department_id is null
      and n.term_id = v_to
      and (n.name = s.previous_department_name or n.lineage_id in (
        select od.lineage_id from public.departments od where od.term_id = v_from and od.name = s.previous_department_name));

    insert into public.positions (term_id, name, sort_order, is_active)
    select v_to, p.name, p.sort_order, p.is_active
    from public.positions p
    where p.term_id = v_from
      and not exists (select 1 from public.positions n where n.term_id = v_to and n.name = p.name);
    get diagnostics v_n = row_count;
    v_counts := v_counts || jsonb_build_object('positions', v_n);
  end if;

  if 'meeting_templates' = any (p_parts) then
    insert into public.meeting_templates (term_id, name, blocks, is_active, created_by)
    select v_to, t.name, t.blocks, t.is_active, v_user
    from public.meeting_templates t
    where t.term_id = v_from
      and not exists (select 1 from public.meeting_templates n where n.term_id = v_to and n.name = t.name);
    get diagnostics v_n = row_count;
    v_counts := v_counts || jsonb_build_object('meeting_templates', v_n);
  end if;

  return jsonb_build_object('counts', v_counts);
end;
$function$;

drop table public.finance_file_cleanup, public.finance_doc_versions, public.finance_docs, public.finance_form_versions, public.finance_forms;
delete from public.tasks where id in (select task_id from finance_tasks);
delete from public.notifications where kind = 'FINANCE_REVIEW';
alter table public.notifications drop constraint notifications_kind;
alter table public.notifications add constraint notifications_kind check (kind in (
  'TASK_CREATED', 'TASK_ASSIGNED', 'TASK_REVIEW', 'SUGGESTION_SUBMITTED', 'SUGGESTION_ASSIGNED', 'SUGGESTION_STATUS'));

drop function
  private.can_access_finance_object(text, text),
  private.can_edit_finance_doc(uuid),
  private.can_purge_finance_file(text),
  private.can_read_finance_file(text),
  private.can_view_finance_doc(uuid),
  private.can_view_finance_item(uuid, boolean),
  private.deletable_finance_version(text),
  private.delete_finance_version_record(),
  private.finance_department_id(uuid),
  private.finance_role(uuid),
  private.finish_finance_file_purge(),
  private.guard_finance_review(),
  private.init_finance_doc_qa(),
  private.is_finance_member_of(uuid, uuid),
  private.is_previous_term_form_file(text),
  private.remember_finance_assignee(),
  private.require_finance_file(uuid, text, text),
  private.term_id_from_path(text),
  private.unprotected_finance_version(text),
  public.add_finance_doc_version(uuid, text, text, text),
  public.assign_finance_doc(uuid, uuid),
  public.create_finance_doc(uuid, text, text, date, uuid, uuid),
  public.create_finance_doc_with_event(uuid, text, text, date, uuid, uuid, text),
  public.deletable_finance_versions(uuid),
  public.import_finance_doc(uuid, text, text, date, boolean, text, text),
  public.record_finance_review(uuid, integer, text),
  public.register_finance_form(uuid, text, text, boolean, text, text),
  public.remove_finance_item(uuid, boolean),
  public.save_finance_form(uuid, uuid, text, boolean, text, text),
  public.save_finance_web_version(uuid, text, text, integer),
  public.set_finance_department(uuid),
  public.set_finance_reviewer(uuid, uuid);
alter table public.departments drop column is_finance;
