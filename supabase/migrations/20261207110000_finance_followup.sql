alter table public.notifications drop constraint notifications_kind;
alter table public.notifications add constraint notifications_kind
  check (kind in ('TASK_CREATED','SUGGESTION_SUBMITTED','SUGGESTION_ASSIGNED','FINANCE_REVIEW'));

alter table public.finance_forms add column description text not null default '' check (length(description) <= 300);
alter table public.finance_docs
  add column reviewer_id uuid references public.profiles(id) on delete set null,
  add column reviewed_version integer,
  add column review_result text check (review_result in ('OK','CHANGES'));
alter table public.finance_doc_versions add column review_protected boolean not null default false;

-- Infer protection for old reviews. New reviews protect the exact version in the status transaction.
update public.finance_doc_versions v
set review_protected = true
from public.finance_docs d
where v.doc_id = d.id and exists (
  select 1 from public.activity_logs l
  where l.resource_type = 'TASK' and l.resource_id = d.task_id
    and l.after_summary->>'status' in ('REVIEW','DONE') and l.created_at >= v.created_at
    and not exists (
      select 1 from public.finance_doc_versions n
      where n.doc_id = v.doc_id and n.version > v.version and n.created_at <= l.created_at
    )
);

create or replace function private.unprotected_finance_version(p_path text)
returns uuid language sql stable security definer set search_path = '' as $$
  select v.id from public.finance_doc_versions v
  join public.finance_docs d on d.id = v.doc_id
  where v.file_path = p_path and not d.is_reference and d.task_id is not null and not v.review_protected
    and exists (select 1 from public.finance_doc_versions n where n.doc_id = d.id and n.version > v.version)
    and not exists (select 1 from public.finance_form_versions f where f.file_path = p_path)
    and not exists (select 1 from public.finance_doc_versions s where s.file_path = p_path and s.id <> v.id)
$$;

-- On completed work prior-version cleanup is reserved for the finance director.
create or replace function private.deletable_finance_version(p_path text)
returns uuid language sql stable security definer set search_path = '' as $$
  select v.id from public.finance_doc_versions v
  join public.finance_docs d on d.id = v.doc_id
  join public.tasks t on t.id = d.task_id
  where v.id = private.unprotected_finance_version(p_path)
    and (private.finance_role(d.term_id) = 'DIRECTOR'
      or (private.finance_role(d.term_id) = 'EXECUTIVE' and t.status <> 'DONE'))
$$;

create function private.guard_finance_review()
returns trigger language plpgsql security definer set search_path = '' as $$
declare
  d public.finance_docs%rowtype;
  v public.finance_doc_versions%rowtype;
begin
  select * into d from public.finance_docs where task_id = new.id;
  if not found then return new; end if;
  select * into v from public.finance_doc_versions where doc_id = d.id order by version desc limit 1;
  if v.id is null then
    raise exception '검토할 파일을 먼저 업로드해 주세요.' using errcode = '55000';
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
revoke all on function private.guard_finance_review() from public;
create trigger finance_protect_review_version before update of status on public.tasks
for each row when (old.status is distinct from new.status and new.status in ('REVIEW','DONE'))
execute function private.guard_finance_review();

create function public.set_finance_reviewer(p_doc_id uuid, p_reviewer_id uuid)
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
     or (d.sensitive and p_reviewer_id <> d.created_by)) then
    raise exception '이 문서를 볼 수 있는 다른 재무국 구성원을 지정해 주세요.' using errcode = '22023';
  end if;
  update public.finance_docs set reviewer_id = p_reviewer_id, reviewed_version = null, review_result = null
  where id = d.id and reviewer_id is distinct from p_reviewer_id;
  if found and t.status = 'REVIEW' and p_reviewer_id is not null then
    insert into public.notifications (user_id,kind,task_id) values (p_reviewer_id,'FINANCE_REVIEW',t.id);
  end if;
end;
$$;

create function public.record_finance_review(p_doc_id uuid, p_version integer, p_result text)
returns void language plpgsql security definer set search_path = '' as $$
declare
  d public.finance_docs%rowtype;
  t public.tasks%rowtype;
begin
  select * into d from public.finance_docs where id = p_doc_id for update;
  if d.reviewer_id is null or d.reviewer_id is distinct from (select auth.uid()) or not private.can_view_finance_doc(d.id) then
    raise exception '지정된 검토자만 결과를 남길 수 있습니다.' using errcode = '42501';
  end if;
  select * into t from public.tasks where id = d.task_id for update;
  if t.status is distinct from 'REVIEW' or d.reviewer_id = t.assignee_id or p_version is null or p_version is distinct from
    (select max(version) from public.finance_doc_versions where doc_id = d.id) then
    raise exception '현재 검토 중인 최신 파일을 다시 열어 주세요.' using errcode = '40001';
  end if;
  if p_result is null or p_result not in ('OK','CHANGES') then
    raise exception '검토 결과를 선택해 주세요.' using errcode = '22023';
  end if;
  update public.finance_docs set reviewed_version = p_version, review_result = p_result where id = d.id;
end;
$$;

create function public.register_finance_form(p_term_id uuid, p_name text, p_description text, p_sensitive boolean, p_file_path text, p_file_name text)
returns uuid language plpgsql security definer set search_path = '' as $$
declare v_id uuid;
begin
  v_id := public.save_finance_form(null,p_term_id,p_name,p_sensitive,p_file_path,p_file_name);
  update public.finance_forms set description = trim(coalesce(p_description,'')) where id = v_id;
  return v_id;
end;
$$;

-- Cleanup is retried through the Storage API when it cannot complete after the DB transaction.
create table public.finance_file_cleanup (
  file_path text primary key,
  term_id uuid not null references public.terms(id)
);
alter table public.finance_file_cleanup enable row level security;

create function public.remove_finance_item(p_id uuid, p_form boolean)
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
  return query select file_path from public.finance_file_cleanup where term_id = v_term;
end;
$$;

create function private.can_purge_finance_file(p_path text)
returns boolean language sql stable security definer set search_path = '' as $$
  select exists(select 1 from public.finance_file_cleanup q
    where q.file_path = p_path and private.finance_role(q.term_id) = 'DIRECTOR')
    and not exists(select 1 from public.finance_doc_versions where file_path = p_path)
    and not exists(select 1 from public.finance_form_versions where file_path = p_path)
$$;
revoke all on function private.can_purge_finance_file(text) from public;
grant execute on function private.can_purge_finance_file(text) to authenticated;
create policy "finance files: managers find deleted items" on storage.objects for select to authenticated
using (bucket_id = 'finance-files' and private.can_purge_finance_file(name));
create policy "finance files: managers purge deleted items" on storage.objects for delete to authenticated
using (bucket_id = 'finance-files' and private.can_purge_finance_file(name));

create function private.finish_finance_file_purge()
returns trigger language plpgsql security definer set search_path = '' as $$
begin
  delete from public.finance_file_cleanup where file_path = old.name;
  return old;
end;
$$;
revoke all on function private.finish_finance_file_purge() from public;
create trigger finance_file_purge_done after delete on storage.objects
for each row when (old.bucket_id = 'finance-files') execute function private.finish_finance_file_purge();

revoke all on function public.set_finance_reviewer(uuid,uuid),public.record_finance_review(uuid,integer,text),
  public.register_finance_form(uuid,text,text,boolean,text,text),public.remove_finance_item(uuid,boolean) from public;
grant execute on function public.set_finance_reviewer(uuid,uuid),public.record_finance_review(uuid,integer,text),
  public.register_finance_form(uuid,text,text,boolean,text,text),public.remove_finance_item(uuid,boolean) to authenticated;

create or replace function public.add_finance_doc_version(p_doc_id uuid, p_file_path text, p_file_name text, p_note text)
returns integer language plpgsql volatile security definer set search_path = '' as $$
declare
  v_doc public.finance_docs%rowtype;
  v_status public.task_status;
  v_next integer;
begin
  select * into v_doc from public.finance_docs where id = p_doc_id for update;
  if not found or not private.can_edit_finance_doc(p_doc_id) then
    raise exception '담당자나 재무국장만 새 버전을 올릴 수 있습니다.' using errcode = '42501';
  end if;
  if v_doc.is_reference then
    raise exception '참고 자료는 새 버전을 올릴 수 없습니다.' using errcode = '55000';
  end if;
  if v_doc.task_id is not null then
    select status into v_status from public.tasks where id = v_doc.task_id for update;
    if v_status in ('REVIEW', 'DONE') then
      raise exception '검토 중이거나 완료된 문서는 고칠 수 없습니다. 다시 하기로 돌려받은 뒤 올려 주세요.' using errcode = '55000';
    end if;
  end if;
  perform private.require_finance_file(v_doc.term_id, p_file_path, p_file_name);
  select coalesce(max(version), 0) + 1 into v_next from public.finance_doc_versions where doc_id = p_doc_id;
  begin
    insert into public.finance_doc_versions (doc_id, version, file_path, file_name, note, uploaded_by)
    values (p_doc_id, v_next, p_file_path, p_file_name, coalesce(trim(p_note), ''), (select auth.uid()));
  exception when check_violation then
    raise exception '메모는 300자까지 쓸 수 있습니다.' using errcode = '23514';
  end;
  if v_status = 'TODO' then
    update public.tasks set status = 'IN_PROGRESS' where id = v_doc.task_id;
  end if;
  return v_next;
end;
$$;

create or replace function public.delete_task(p_task_id uuid)
returns void
language plpgsql
volatile
security definer
set search_path = ''
as $$
declare
  v_task public.tasks%rowtype;
begin
  v_task := private.lock_visible_task(p_task_id);
  if not private.can_manage_task(v_task) then
    raise exception '이 업무를 지울 권한이 없습니다.' using errcode = '42501';
  end if;

  if exists (select 1 from public.finance_docs where task_id = p_task_id) then
    raise exception '연결된 재무 업무는 재무국 업무 화면에서 삭제해 주세요.' using errcode = '55000';
  end if;
  delete from public.tasks where id = p_task_id;
  perform private.log_activity(v_task.term_id, 'TASK', v_task.id, 'DELETE',
    jsonb_build_object('title', v_task.title), null);
end;
$$;
