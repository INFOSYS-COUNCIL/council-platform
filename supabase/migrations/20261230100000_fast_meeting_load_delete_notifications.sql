-- 회의록·페이지 본문을 빨리 읽기, 알림 삭제.

-- 문제: 본문을 열 때 meeting_crdt_updates의 RLS가 Update 한 줄마다 can_view_meeting을 불렀다(2,156줄에 3.2초).
-- 해결: 권한을 한 번만 검사하고 그 뒤 Update를 순번 순서로 돌려준다. 볼 수 없는 회의록이면 빈 결과다.
create function public.meeting_updates_after(p_meeting_id uuid, p_after bigint)
returns table (sequence_no bigint, update_bytes bytea)
language sql
stable
security definer
set search_path = ''
as $$
  select u.sequence_no, u.update_bytes
  from public.meeting_crdt_updates u
  where u.meeting_id = p_meeting_id
    and u.sequence_no > p_after
    and (select private.can_view_meeting(p_meeting_id))
  order by u.sequence_no
  limit 500;
$$;

revoke execute on function public.meeting_updates_after(uuid, bigint) from public, anon;
grant execute on function public.meeting_updates_after(uuid, bigint) to authenticated;

-- 내 알림 하나를 지운다. 인자 없이 부르면 읽은 알림을 모두 지운다(안 읽은 알림은 남긴다).
create function public.delete_notifications(p_id uuid default null)
returns void
language sql
volatile
security definer
set search_path = ''
as $$
  delete from public.notifications
  where user_id = (select auth.uid())
    and case when p_id is null then read_at is not null else id = p_id end
$$;

revoke execute on function public.delete_notifications(uuid) from public, anon;
grant execute on function public.delete_notifications(uuid) to authenticated;
