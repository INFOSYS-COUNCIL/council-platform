-- 회의록 편집자별 수정량을 DB에서 더해 준다.
-- 문제: 회의록을 열 때마다 화면이 저장된 Update 전체(수천 개)를 내려받아 사람별로 셌다. 권한도 줄마다 검사했다.
-- 해결: 사람별 합계 몇 줄만 돌려주고, 권한은 한 번만 검사한다. 볼 수 없는 회의록이면 빈 결과다.
-- 순서를 정하는 용도라 글자 수 대신 저장한 크기(바이트)를 쓴다.
create function public.meeting_edit_amounts(p_meeting_id uuid)
returns table (user_id uuid, amount bigint)
language sql
stable
security definer
set search_path = ''
as $$
  select u.actor_id, sum(octet_length(u.update_bytes))::bigint
  from public.meeting_crdt_updates u
  where u.meeting_id = p_meeting_id
    and (select private.can_view_meeting(p_meeting_id))
  group by u.actor_id;
$$;

revoke execute on function public.meeting_edit_amounts(uuid) from public, anon;
grant execute on function public.meeting_edit_amounts(uuid) to authenticated;
