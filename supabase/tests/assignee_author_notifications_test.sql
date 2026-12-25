-- 업무 배정 알림(담당자)과 건의 상태 변경 알림(작성자)
-- 실행: npx supabase test db
-- 모든 계정은 가짜다. 트랜잭션 끝에 rollback되어 DB에 남지 않는다.
begin;
select plan(9);

-- E: 회장단 / D: 재무국 국장 / M1·M2·M3: 재무국 국원 / S: 학생(건의 작성자)
insert into auth.users (id, aud, role, email, email_confirmed_at, raw_app_meta_data, raw_user_meta_data)
select ('c4000000-0000-0000-0000-00000000000' || n)::uuid, 'authenticated', 'authenticated',
  'test.an.' || n || '@hanyang.ac.kr', now(), '{"provider":"google"}', '{}'
from generate_series(1, 6) n;

insert into public.memberships (term_id, user_id, role, department_id)
select '00000000-0000-0000-0000-000000000001', u.id::uuid, u.role::public.member_role, d.id
from (values
  ('c4000000-0000-0000-0000-000000000001', 'EXECUTIVE', null),
  ('c4000000-0000-0000-0000-000000000002', 'DIRECTOR', '재무국'),
  ('c4000000-0000-0000-0000-000000000003', 'MEMBER', '재무국'),
  ('c4000000-0000-0000-0000-000000000004', 'MEMBER', '재무국'),
  ('c4000000-0000-0000-0000-000000000005', 'MEMBER', '재무국')
) as u (id, role, dept)
left join public.departments d
  on d.term_id = '00000000-0000-0000-0000-000000000001' and d.name = u.dept;

create temp table ids (name text primary key, id uuid not null);
grant select, insert on ids to authenticated;

-- 테스트용: 이 업무·건의로 간 알림을 '받은 사람 끝 번호:종류'로 모은다
create function pg_temp.sent(p_name text) returns text language sql security definer as $$
  select coalesce(string_agg(right(n.user_id::text, 1) || ':' || n.kind, ' ' order by n.user_id, n.kind), '')
  from public.notifications n
  where coalesce(n.task_id, n.suggestion_id) = (select id from ids where name = p_name)
    and n.user_id::text like 'c4000000%'
$$;

set local role authenticated;

-- ---------------------------------------------------------------------
-- 업무 배정
-- ---------------------------------------------------------------------
set local request.jwt.claims = '{"sub":"c4000000-0000-0000-0000-000000000002","role":"authenticated"}';
insert into ids select 't', (public.create_task_with_assignees(
  '00000000-0000-0000-0000-000000000001',
  (select id from public.departments where term_id = '00000000-0000-0000-0000-000000000001' and name = '재무국'),
  '배정 알림 시험', '',
  array['c4000000-0000-0000-0000-000000000002', 'c4000000-0000-0000-0000-000000000003', 'c4000000-0000-0000-0000-000000000004']::uuid[])).id;
select is(pg_temp.sent('t'), '1:TASK_CREATED 3:TASK_ASSIGNED 4:TASK_ASSIGNED',
  '업무를 만들며 배정하면 / 담당자 모두에게 배정 알림이 가고 / 만든 본인에게는 가지 않는다');

select public.set_task_assignees((select id from ids where name = 't'),
  array['c4000000-0000-0000-0000-000000000004', 'c4000000-0000-0000-0000-000000000005']::uuid[]);
select is(pg_temp.sent('t'), '1:TASK_CREATED 3:TASK_ASSIGNED 4:TASK_ASSIGNED 5:TASK_ASSIGNED',
  '담당자를 바꾸면 / 새로 들어온 사람에게만 / 알림이 간다');

select public.update_task_with_assignees((select id from ids where name = 't'), '제목만 바꿈',
  array['c4000000-0000-0000-0000-000000000004', 'c4000000-0000-0000-0000-000000000005']::uuid[], 'NORMAL', null, null);
select is(pg_temp.sent('t'), '1:TASK_CREATED 3:TASK_ASSIGNED 4:TASK_ASSIGNED 5:TASK_ASSIGNED',
  '담당자를 그대로 두고 저장하면 / 알림이 / 다시 가지 않는다');

insert into ids select 't2', (public.create_task_with_assignees(
  '00000000-0000-0000-0000-000000000001',
  (select id from public.departments where term_id = '00000000-0000-0000-0000-000000000001' and name = '재무국'),
  '회장단 배정', '', array['c4000000-0000-0000-0000-000000000001']::uuid[])).id;
select is(pg_temp.sent('t2'), '1:TASK_ASSIGNED',
  '회장단을 담당자로 정해 업무를 만들면 / 새 업무 알림 없이 / 배정 알림 하나만 간다');

-- ---------------------------------------------------------------------
-- 건의 상태
-- ---------------------------------------------------------------------
set local request.jwt.claims = '{"sub":"c4000000-0000-0000-0000-000000000006","role":"authenticated"}';
insert into ids select 's', public.submit_suggestion('상태 알림 시험', '내용', gen_random_uuid());
insert into ids select 'w', public.submit_suggestion('철회 시험', '내용', gen_random_uuid());
select public.withdraw_suggestion((select id from ids where name = 'w'));
select is(pg_temp.sent('w'), '1:SUGGESTION_SUBMITTED',
  '작성자가 철회하면 / 상태 알림이 / 가지 않는다');

set local request.jwt.claims = '{"sub":"c4000000-0000-0000-0000-000000000001","role":"authenticated"}';
select public.change_suggestion_status((select id from ids where name = 's'), 'IN_REVIEW');
select public.change_suggestion_status((select id from ids where name = 's'), 'IN_REVIEW');
select is(pg_temp.sent('s'), '1:SUGGESTION_SUBMITTED 6:SUGGESTION_STATUS',
  '상태가 바뀌면 / 작성자에게 / 한 번만 알림이 간다');
select is((select count(*)::int from public.notifications where kind = 'SUGGESTION_STATUS'), 0,
  '작성자에게 간 알림은 / 회장단에게도 / 보이지 않는다');

set local request.jwt.claims = '{"sub":"c4000000-0000-0000-0000-000000000006","role":"authenticated"}';
select is((select s.title from public.notifications n join public.suggestions s on s.id = n.suggestion_id where n.kind = 'SUGGESTION_STATUS'),
  '상태 알림 시험', '작성자는 / 알림에서 / 건의 제목을 볼 수 있다');

set local request.jwt.claims = '{"sub":"c4000000-0000-0000-0000-000000000001","role":"authenticated"}';
insert into ids select 'own', public.submit_suggestion('회장단이 낸 건의', '내용', gen_random_uuid());
select public.change_suggestion_status((select id from ids where name = 'own'), 'IN_REVIEW');
select is(pg_temp.sent('own'), '',
  '자기 건의를 / 직접 처리하면 / 알림이 가지 않는다');

select * from finish();
rollback;
