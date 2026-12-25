-- 알림 하나만 읽음으로 표시할 수 있게 한다. 인자 없이 부르면 전처럼 내 알림을 모두 읽음으로 바꾼다.
drop function public.mark_notifications_read();

create function public.mark_notifications_read(p_id uuid default null)
returns void
language sql
volatile
security definer
set search_path = ''
as $$
  update public.notifications set read_at = now()
  where user_id = (select auth.uid()) and read_at is null and (p_id is null or id = p_id)
$$;

revoke execute on function public.mark_notifications_read(uuid) from public, anon;
grant execute on function public.mark_notifications_read(uuid) to authenticated;
