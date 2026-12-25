-- 빠져 있던 알림 두 가지: 업무 담당자로 배정되면 그 사람에게, 건의 처리 상태가 바뀌면 작성자에게.
alter table public.notifications drop constraint notifications_kind;
alter table public.notifications add constraint notifications_kind
  check (kind in ('TASK_CREATED','TASK_ASSIGNED','SUGGESTION_SUBMITTED','SUGGESTION_ASSIGNED','SUGGESTION_STATUS','FINANCE_REVIEW'));

-- 스스로 맡은 사람은 뺀다. 새 업무를 만들며 배정한 경우 "새 업무" 알림 대신 배정 알림 하나만 남긴다.
create function private.notify_task_assigned(p_task_id uuid, p_user_ids uuid[])
returns void
language sql
volatile
security definer
set search_path = ''
as $$
  delete from public.notifications
  where task_id = p_task_id and user_id = any(p_user_ids) and kind = 'TASK_CREATED' and created_at = now();
  insert into public.notifications (user_id, kind, task_id)
  select u, 'TASK_ASSIGNED', p_task_id
  from unnest(p_user_ids) u
  where u is distinct from (select auth.uid());
$$;
revoke all on function private.notify_task_assigned(uuid, uuid[]) from public, anon, authenticated;

create function private.notify_new_assignee()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if new.assignee_id is not null and not private.is_task_assignee(new.id, new.assignee_id) then
    perform private.notify_task_assigned(new.id, array[new.assignee_id]);
  end if;
  return null;
end;
$$;
revoke all on function private.notify_new_assignee() from public, anon, authenticated;

-- 트리거는 이름순으로 돈다. 담당자 목록을 바꾸는 tasks_sync_assignee보다 먼저 돌아야 이미 담당자였는지 알 수 있다.
create trigger tasks_notify_new_assignee
  after insert or update of assignee_id on public.tasks
  for each row execute function private.notify_new_assignee();

-- 전과 같고, 새로 들어온 나머지 담당자에게 알리는 부분만 더했다.
create or replace function public.set_task_assignees(p_task_id uuid, p_user_ids uuid[])
returns public.tasks language plpgsql volatile security definer set search_path = '' as $$
declare
  v_task public.tasks%rowtype;
  v_before uuid[];
  v_ids uuid[];
begin
  v_task := private.lock_visible_task(p_task_id);
  perform private.require_not_archived(v_task);
  if not private.can_manage_task(v_task) then
    raise exception '이 업무의 담당자를 바꿀 권한이 없습니다.' using errcode = '42501';
  end if;
  if p_user_ids is null or array_position(p_user_ids, null) is not null then
    raise exception '담당자 목록을 확인해 주세요.' using errcode = '22023';
  end if;
  select coalesce(array_agg(a.user_id order by a.user_id), '{}'::uuid[]) into v_before
  from public.task_assignees a where a.task_id = p_task_id;
  v_ids := array(select distinct u from unnest(p_user_ids) u order by u);
  if exists(select 1 from unnest(v_ids) u where not (u = any(v_before)) and not private.is_active_member_of(v_task.term_id, u)) then
    raise exception '담당자는 이 기수의 활성 구성원이어야 합니다.' using errcode = '22023';
  end if;
  if v_before = v_ids then return v_task; end if;
  update public.tasks set assignee_id = v_ids[1] where id = p_task_id returning * into v_task;
  delete from public.task_assignees where task_id = p_task_id;
  insert into public.task_assignees(task_id, user_id) select p_task_id, u from unnest(v_ids) u;
  -- 대표 담당자(v_ids[1])가 새로 들어왔으면 tasks_notify_new_assignee가 이미 알렸다
  perform private.notify_task_assigned(p_task_id,
    array(select u from unnest(v_ids) u where u <> v_ids[1] and not (u = any(v_before))));
  perform private.log_activity(v_task.term_id, 'TASK', p_task_id, 'ASSIGNEE_CHANGE',
    jsonb_build_object('assignee_ids', v_before), jsonb_build_object('assignee_ids', v_ids));
  return v_task;
end;
$$;

-- 철회(CLOSED)는 작성자가 직접 하므로 알리지 않는다.
create function private.notify_suggestion_status()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  insert into public.notifications (user_id, kind, suggestion_id)
  select a.author_user_id, 'SUGGESTION_STATUS', new.id
  from public.suggestion_authors a
  where a.suggestion_id = new.id and a.author_user_id is distinct from (select auth.uid());
  return null;
end;
$$;
revoke all on function private.notify_suggestion_status() from public, anon, authenticated;

create trigger suggestions_notify_status
  after update of status on public.suggestions
  for each row when (new.status is distinct from old.status and new.status <> 'CLOSED')
  execute function private.notify_suggestion_status();
