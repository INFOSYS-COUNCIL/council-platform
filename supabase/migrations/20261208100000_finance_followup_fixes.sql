-- INF-138 리뷰 반영: 검토자 겸 담당자, 기존 민감 업무 배정, 파일 정리 기록, 파일 없는 업무 상태 변경

-- 1) 1차 검토자를 담당자로 바꾸면 검토자 지정을 지운다(같은 사람이 검토할 수 없어 승인이 막히던 문제)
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
  if p_assignee_id is not null and v_doc.reviewer_id = p_assignee_id then
    update public.finance_docs set reviewer_id = null, reviewed_version = null, review_result = null where id = v_doc.id;
    delete from public.notifications where task_id = v_doc.task_id and kind = 'FINANCE_REVIEW' and user_id = p_assignee_id;
  end if;
  perform private.log_activity(v_doc.term_id, 'TASK', v_doc.task_id, 'ASSIGNEE_CHANGE', null, jsonb_build_object('assignee', p_assignee_id));
end;
$$;

-- 2) 민감 업무는 이제 국원이 볼 수 없다. 기존에 국원에게 배정된 민감 업무는 미배정으로 돌려
--    재무국장 화면에 "미배정"으로 드러나게 한다(업무·버전 기록은 그대로 둔다).
update public.tasks t set assignee_id = null
from public.finance_docs d
where d.task_id = t.id and d.sensitive and t.assignee_id is not null
  and not exists (select 1 from public.memberships m where m.term_id = d.term_id
    and m.user_id = t.assignee_id and m.is_active and m.role = 'DIRECTOR');
delete from public.task_assignees a
using public.finance_docs d
where d.task_id = a.task_id and d.sensitive
  and not exists (select 1 from public.memberships m where m.term_id = d.term_id
    and m.user_id = a.user_id and m.is_active and m.role = 'DIRECTOR');

-- 3) 저장소에서 이미 사라진 파일의 정리 기록은 지운다(남아 있으면 삭제할 때마다 정리 실패로 보인다)
create or replace function public.remove_finance_item(p_id uuid, p_form boolean)
returns setof text language plpgsql security definer set search_path = '' as $$
declare
  v_term uuid;
  v_task uuid;
  v_title text;
  v_paths text[];
begin
  if p_form then
    select term_id, name into v_term, v_title from public.finance_forms where id = p_id for update;
  else
    select term_id, task_id, title into v_term, v_task, v_title from public.finance_docs where id = p_id for update;
  end if;
  if v_term is null or private.finance_role(v_term) is distinct from 'DIRECTOR' then
    raise exception '재무국장만 이 항목을 삭제할 수 있습니다.' using errcode = '42501';
  end if;
  if p_form then
    if exists(select 1 from public.finance_docs d
      left join public.finance_form_versions v on v.id = d.form_version_id
      where d.form_id = p_id or v.form_id = p_id) then
      raise exception '이 양식으로 만든 업무를 먼저 정리해 주세요.' using errcode = '55000';
    end if;
    select array_agg(file_path) into v_paths from public.finance_form_versions where form_id = p_id;
    delete from public.finance_forms where id = p_id;
  else
    select array_agg(file_path) into v_paths from public.finance_doc_versions where doc_id = p_id;
    delete from public.finance_docs where id = p_id;
    if v_task is not null then
      delete from public.tasks where id = v_task;
      perform private.log_activity(v_term,'TASK',v_task,'DELETE',jsonb_build_object('title',v_title),null);
    end if;
  end if;
  insert into public.finance_file_cleanup(file_path,term_id)
  select distinct p,v_term from unnest(v_paths) p
  where exists(select 1 from storage.objects where bucket_id = 'finance-files' and name = p)
    and not exists(select 1 from public.finance_doc_versions where file_path = p)
    and not exists(select 1 from public.finance_form_versions where file_path = p)
  on conflict do nothing;
  delete from public.finance_file_cleanup q
  where q.term_id = v_term
    and not exists(select 1 from storage.objects where bucket_id = 'finance-files' and name = q.file_path);
  return query select file_path from public.finance_file_cleanup where term_id = v_term;
end;
$$;

-- 4) 파일을 올리지 않은 업무도 예전처럼 검토 요청·완료할 수 있다. 1차 검토자가 있으면 검토할 파일이 필요하다.
create or replace function private.guard_finance_review()
returns trigger language plpgsql security definer set search_path = '' as $$
declare
  d public.finance_docs%rowtype;
  v public.finance_doc_versions%rowtype;
begin
  select * into d from public.finance_docs where task_id = new.id;
  if not found then return new; end if;
  select * into v from public.finance_doc_versions where doc_id = d.id order by version desc limit 1;
  if v.id is null then
    if d.reviewer_id is null then return new; end if;
    raise exception '1차 검토할 파일을 먼저 업로드해 주세요.' using errcode = '55000';
  end if;
  if new.status = 'DONE' and d.reviewer_id is not null
    and (not private.is_finance_member_of(d.term_id,d.reviewer_id) or d.reviewer_id = new.assignee_id or d.review_result is distinct from 'OK' or d.reviewed_version is distinct from v.version) then
    raise exception '현재 파일의 1차 검토를 완료해 주세요.' using errcode = '55000';
  end if;
  update public.finance_doc_versions set review_protected = true where id = v.id;
  if new.status = 'REVIEW' and d.reviewer_id is not null then
    insert into public.notifications (user_id,kind,task_id) values (d.reviewer_id,'FINANCE_REVIEW',new.id);
  end if;
  return new;
end;
$$;
