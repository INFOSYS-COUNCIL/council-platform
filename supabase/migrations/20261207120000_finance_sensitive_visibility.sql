-- Sensitive finance items are visible only to the active finance director and executive team.
create function private.can_view_finance_item(p_term_id uuid, p_sensitive boolean)
returns boolean language sql stable security definer set search_path = '' as $$
  select coalesce(private.finance_role(p_term_id) in ('DIRECTOR','EXECUTIVE')
    or (not p_sensitive and private.finance_role(p_term_id) = 'MEMBER'), false)
$$;
revoke all on function private.can_view_finance_item(uuid,boolean) from public;
grant execute on function private.can_view_finance_item(uuid,boolean) to authenticated, service_role;

alter policy "finance forms: finance members" on public.finance_forms
  using (private.can_view_finance_item(term_id,sensitive));
alter policy "finance form versions: finance members" on public.finance_form_versions
  using (exists(select 1 from public.finance_forms f
    where f.id = form_id and private.can_view_finance_item(f.term_id,f.sensitive)));

create or replace function private.can_view_finance_doc(p_doc_id uuid)
returns boolean language sql stable security definer set search_path = '' as $$
  select coalesce((select private.can_view_finance_item(d.term_id,d.sensitive)
    from public.finance_docs d where d.id = p_doc_id), false)
$$;


create or replace function private.can_edit_finance_doc(p_doc_id uuid)
returns boolean language sql stable security definer set search_path = '' as $$
  select coalesce((
    select private.finance_role(d.term_id) in ('EXECUTIVE', 'DIRECTOR')
      or (not d.sensitive and d.task_id is not null and private.finance_role(d.term_id) = 'MEMBER'
          and private.is_task_assignee(d.task_id, (select auth.uid())))
    from public.finance_docs d where d.id = p_doc_id
  ), false)
$$;


-- Apply the same restriction to linked tasks, including direct URLs and dependent task reads.
create or replace function private.can_view_task_values(
  p_task_id uuid,
  p_term_id uuid,
  p_department_id uuid,
  p_creator_id uuid,
  p_assignee_id uuid,
  p_manager_id uuid,
  p_visibility public.visibility_mode
)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select not exists (
    select 1 from public.finance_docs d
    where d.task_id = p_task_id and d.sensitive and not private.can_view_finance_item(d.term_id,true)
  ) and exists (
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


-- A referenced sensitive file must pass finance permissions even for its original uploader.
create function private.can_access_finance_object(p_path text, p_owner text)
returns boolean language sql stable security definer set search_path = '' as $$
  select not exists (
    select 1 from public.finance_form_versions v join public.finance_forms f on f.id = v.form_id
    where v.file_path = p_path and f.sensitive and not private.can_view_finance_item(f.term_id,true)
  ) and not exists (
    select 1 from public.finance_doc_versions v join public.finance_docs d on d.id = v.doc_id
    where v.file_path = p_path and d.sensitive and not private.can_view_finance_item(d.term_id,true)
  ) and (private.can_read_finance_file(p_path) or p_owner = (select auth.uid())::text)
$$;
revoke all on function private.can_access_finance_object(text,text) from public;
grant execute on function private.can_access_finance_object(text,text) to authenticated;
alter policy "finance files: viewers read" on storage.objects
  using (bucket_id = 'finance-files' and private.can_access_finance_object(name,owner_id));


create or replace function public.create_finance_doc(
  p_form_id uuid, p_title text, p_semester text, p_base_date date, p_assignee_id uuid, p_request_id uuid
)
returns uuid language plpgsql volatile security definer set search_path = '' as $$
declare
  v_form public.finance_forms%rowtype;
  v_version public.finance_form_versions%rowtype;
  v_role text;
  v_dept uuid;
  v_manager uuid;
  v_task uuid;
  v_doc uuid;
begin
  if p_request_id is not null then
    select id into v_doc from public.finance_docs where created_by = (select auth.uid()) and request_id = p_request_id;
    if found then return v_doc; end if;
  end if;
  select * into v_form from public.finance_forms where id = p_form_id;
  if not found then raise exception '양식을 찾을 수 없습니다.' using errcode = '42501'; end if;
  v_role := private.finance_role(v_form.term_id);
  if v_role is null or (v_form.sensitive and v_role = 'MEMBER') then
    raise exception '재무국 구성원만 업무를 만들 수 있습니다.' using errcode = '42501';
  end if;
  -- 국원이 만들면 미배정. 국장·회장단이 고른 담당자는 재무국 활성 구성원이어야 한다
  if v_role = 'MEMBER' then
    p_assignee_id := null;
  elsif p_assignee_id is not null and not private.is_finance_member_of(v_form.term_id, p_assignee_id) then
    raise exception '담당자는 이 기수 재무국 구성원이어야 합니다.' using errcode = '22023';
  end if;
  if v_form.sensitive and p_assignee_id is not null and not exists (
    select 1 from public.memberships m where m.term_id = v_form.term_id
      and m.user_id = p_assignee_id and m.is_active and m.role = 'DIRECTOR'
  ) then raise exception '민감 업무는 재무국장에게만 배정할 수 있습니다.' using errcode = '22023'; end if;
  select * into v_version from public.finance_form_versions where form_id = p_form_id order by version desc limit 1;
  if not found then raise exception '양식 파일이 없습니다.' using errcode = '55000'; end if;

  v_dept := private.finance_department_id(v_form.term_id);
  if v_dept is null then raise exception '재무 담당 부서가 정해지지 않았습니다.' using errcode = '55000'; end if;
  select m.user_id into v_manager from public.memberships m
  where m.term_id = v_form.term_id and m.is_active and m.role = 'DIRECTOR' and m.department_id = v_dept;
  if v_manager is null then
    if v_role = 'EXECUTIVE' then v_manager := (select auth.uid());
    else raise exception '재무국장이 없어 업무를 만들 수 없습니다. 회장단에게 요청해 주세요.' using errcode = '55000';
    end if;
  end if;

  begin
    insert into public.tasks (term_id, department_id, title, description, creator_id, assignee_id, manager_id, visibility_mode)
    values (v_form.term_id, v_dept, trim(p_title), '재무 문서 업무(양식: ' || v_form.name || ')', (select auth.uid()), p_assignee_id, v_manager,
            case when v_form.sensitive then 'RESTRICTED'::public.visibility_mode else 'DEFAULT'::public.visibility_mode end)
    returning id into v_task;
    insert into public.finance_docs (term_id, form_id, form_version_id, task_id, title, semester, base_date, sensitive, created_by, request_id)
    values (v_form.term_id, v_form.id, v_version.id, v_task, trim(p_title), p_semester, coalesce(p_base_date, current_date), v_form.sensitive, (select auth.uid()), p_request_id)
    returning id into v_doc;
  exception when check_violation then
    raise exception '제목(1~120자)과 학기(예: 2026-2)를 확인해 주세요.' using errcode = '23514';
  end;
  perform private.log_activity(v_form.term_id, 'TASK', v_task, 'CREATE', null, jsonb_build_object('finance_doc', v_doc));
  return v_doc;
end;
$$;

create or replace function public.assign_finance_doc(p_doc_id uuid, p_assignee_id uuid)
returns void language plpgsql volatile security definer set search_path = '' as $$
declare
  v_doc public.finance_docs%rowtype;
  v_role text;
begin
  select * into v_doc from public.finance_docs where id = p_doc_id for update;
  v_role := private.finance_role(v_doc.term_id);
  if v_role is distinct from 'DIRECTOR' and v_role is distinct from 'EXECUTIVE' then
    raise exception '재무국장이나 회장단만 담당자를 지정할 수 있습니다.' using errcode = '42501';
  end if;
  if v_doc.task_id is null then raise exception '참고 자료에는 담당자가 없습니다.' using errcode = '55000'; end if;
  if p_assignee_id is not null and not private.is_finance_member_of(v_doc.term_id, p_assignee_id) then
    raise exception '담당자는 이 기수 재무국 구성원이어야 합니다.' using errcode = '22023';
  end if;
  if v_doc.sensitive and p_assignee_id is not null and not exists (
    select 1 from public.memberships m where m.term_id = v_doc.term_id
      and m.user_id = p_assignee_id and m.is_active and m.role = 'DIRECTOR'
  ) then raise exception '민감 업무는 재무국장에게만 배정할 수 있습니다.' using errcode = '22023'; end if;
  update public.tasks set assignee_id = p_assignee_id where id = v_doc.task_id;
  perform private.log_activity(v_doc.term_id, 'TASK', v_doc.task_id, 'ASSIGNEE_CHANGE', null, jsonb_build_object('assignee', p_assignee_id));
end;
$$;

create or replace function public.set_finance_reviewer(p_doc_id uuid, p_reviewer_id uuid)
returns void language plpgsql security definer set search_path = '' as $$
declare
  d public.finance_docs%rowtype;
  t public.tasks%rowtype;
begin
  select * into d from public.finance_docs where id = p_doc_id for update;
  if d.task_id is null or private.finance_role(d.term_id) is distinct from 'DIRECTOR' then
    raise exception '재무국장만 추가 검토자를 지정할 수 있습니다.' using errcode = '42501';
  end if;
  select * into t from public.tasks where id = d.task_id for update;
  if t.status = 'DONE' then raise exception '완료된 업무의 검토자는 변경할 수 없습니다.' using errcode = '55000'; end if;
  if p_reviewer_id is not null and (p_reviewer_id = t.assignee_id
     or not private.is_finance_member_of(d.term_id, p_reviewer_id)
     or not exists (select 1 from public.memberships m
       where m.term_id = d.term_id and m.user_id = p_reviewer_id and m.is_active and m.role = 'MEMBER')
     or d.sensitive) then
    raise exception '이 문서를 볼 수 있는 다른 재무국 구성원을 지정해 주세요.' using errcode = '22023';
  end if;
  update public.finance_docs set reviewer_id = p_reviewer_id, reviewed_version = null, review_result = null
  where id = d.id and reviewer_id is distinct from p_reviewer_id;
  if found and t.status = 'REVIEW' and p_reviewer_id is not null then
    insert into public.notifications (user_id,kind,task_id) values (p_reviewer_id,'FINANCE_REVIEW',t.id);
  end if;
end;
$$;


-- Existing members cannot review newly restricted items. Keep work and version history.
delete from public.notifications n using public.finance_docs d
where n.task_id = d.task_id and d.sensitive and n.kind = 'FINANCE_REVIEW';
update public.finance_docs set reviewer_id = null, reviewed_version = null, review_result = null
where sensitive and reviewer_id is not null;
