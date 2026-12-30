-- 본문 Update 읽기(권한 한 번만 검사)와 알림 삭제
-- 실행: npx supabase test db
-- 모든 계정은 가짜다. 트랜잭션 끝에 rollback되어 DB에 남지 않는다.
begin;
select plan(9);

-- 1: 회장단 / 2·3: 국원
insert into auth.users (id, aud, role, email, email_confirmed_at, raw_app_meta_data, raw_user_meta_data)
select ('c6000000-0000-0000-0000-00000000000' || n)::uuid, 'authenticated', 'authenticated',
  'test.fl.' || n || '@hanyang.ac.kr', now(), '{"provider":"google"}', '{}'
from generate_series(1, 3) n;
insert into public.memberships (term_id, user_id, role, department_id)
select '00000000-0000-0000-0000-000000000001', ('c6000000-0000-0000-0000-00000000000' || n)::uuid,
  (case when n = 1 then 'EXECUTIVE' else 'MEMBER' end)::public.member_role,
  case when n > 1 then (select id from public.departments where term_id = '00000000-0000-0000-0000-000000000001' and name = '재무국') end
from generate_series(1, 3) n;

-- 국원 2에게만 열린 회의록에 Update 700개
insert into public.meeting_minutes (id, term_id, title, meeting_at, created_by, author_id, kind)
values ('c6000000-0000-0000-0000-0000000000a1', '00000000-0000-0000-0000-000000000001', '빨리 읽기 시험', now(),
  'c6000000-0000-0000-0000-000000000001', 'c6000000-0000-0000-0000-000000000001', 'PAGE');
insert into public.meeting_access_rules (meeting_id, term_id, subject_type, user_id, granted_by)
values ('c6000000-0000-0000-0000-0000000000a1', '00000000-0000-0000-0000-000000000001', 'USER',
  'c6000000-0000-0000-0000-000000000002', 'c6000000-0000-0000-0000-000000000001');
insert into public.meeting_crdt_updates (meeting_id, client_update_id, sequence_no, actor_id, update_bytes)
select 'c6000000-0000-0000-0000-0000000000a1', gen_random_uuid(), n, 'c6000000-0000-0000-0000-000000000001', '\x0000'
from generate_series(1, 700) n;

insert into public.tasks (id, term_id, title, creator_id, manager_id, department_id)
select 'c6000000-0000-0000-0000-0000000000c1', '00000000-0000-0000-0000-000000000001', '알림 삭제 시험',
  'c6000000-0000-0000-0000-000000000001', 'c6000000-0000-0000-0000-000000000001', id
from public.departments where term_id = '00000000-0000-0000-0000-000000000001' and name = '재무국';
insert into public.notifications (id, user_id, kind, task_id, read_at)
select ('c6000000-0000-0000-0000-0000000000b' || n)::uuid, ('c6000000-0000-0000-0000-00000000000' || u)::uuid, 'TASK_CREATED', 'c6000000-0000-0000-0000-0000000000c1', r
from (values (1, 2, null), (2, 2, null), (3, 2, now()), (4, 3, now())) v (n, u, r);
create function pg_temp.left_over() returns text language sql security definer as $$
  select coalesce(string_agg(right(id::text, 1), '' order by id), '') from public.notifications where id::text like 'c6000000%'
$$;

set local role authenticated;
set local request.jwt.claims = '{"sub":"c6000000-0000-0000-0000-000000000002","role":"authenticated"}';
select is((select array[count(*), min(sequence_no), max(sequence_no)] from public.meeting_updates_after('c6000000-0000-0000-0000-0000000000a1', 0)),
  array[500, 1, 500]::bigint[], '볼 수 있는 사람이 처음부터 읽으면 / 500개까지 / 앞에서부터 받는다');
select is((select array[count(*), min(sequence_no), max(sequence_no)] from public.meeting_updates_after('c6000000-0000-0000-0000-0000000000a1', 500)),
  array[200, 501, 700]::bigint[], '이어서 읽으면 / 나머지를 / 받는다');

select public.delete_notifications('c6000000-0000-0000-0000-0000000000b4');
select is(pg_temp.left_over(), '1234', '남의 알림은 / id를 알아도 / 지울 수 없다');
select public.delete_notifications('c6000000-0000-0000-0000-0000000000b1');
select is(pg_temp.left_over(), '234', '내 알림은 / 안 읽었어도 / 하나씩 지울 수 있다');
select public.delete_notifications();
select is(pg_temp.left_over(), '24', '읽은 알림을 모두 지우면 / 안 읽은 것과 / 남의 것은 남는다');

set local request.jwt.claims = '{"sub":"c6000000-0000-0000-0000-000000000003","role":"authenticated"}';
select is((select count(*) from public.meeting_updates_after('c6000000-0000-0000-0000-0000000000a1', 0)), 0::bigint,
  '볼 수 없는 사람에게는 / 본문이 / 나오지 않는다');

reset role;
select ok(not has_function_privilege('anon', 'public.meeting_updates_after(uuid, bigint)', 'execute'), '로그인하지 않으면 / 본문 읽기를 / 부를 수 없다');
select ok(not has_function_privilege('anon', 'public.delete_notifications(uuid)', 'execute'), '로그인하지 않으면 / 알림 삭제를 / 부를 수 없다');
select ok(not has_table_privilege('authenticated', 'public.notifications', 'delete'), '알림 표에서 / 직접 지우는 권한은 / 없다');

select * from finish();
rollback;
