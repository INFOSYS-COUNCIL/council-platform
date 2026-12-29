-- 사용 피드백 2차: 일정 부서 여러 개, 부서 색, 업무 검토 요청 알림, 회의록 구분, 회의록을 페이지로 옮기기
-- 모든 계정은 가짜다. 트랜잭션 끝에 rollback되어 DB에 남지 않는다.
begin;
select plan(27);

insert into public.departments (term_id, name) values
  ('00000000-0000-0000-0000-000000000001', '피드백A국'),
  ('00000000-0000-0000-0000-000000000001', '피드백B국'),
  ('00000000-0000-0000-0000-000000000001', '피드백C국');

-- 1: 회장단 / 2: A국 국장 / 3: A국 국원 / 4: B국 국원 / 5: C국 국원
insert into auth.users (id, aud, role, email, email_confirmed_at, raw_app_meta_data, raw_user_meta_data)
select ('c5000000-0000-0000-0000-00000000000' || n)::uuid, 'authenticated', 'authenticated',
  'test.f2.' || n || '@hanyang.ac.kr', now(), '{"provider":"google"}', '{}'
from generate_series(1, 5) n;
insert into public.memberships (term_id, user_id, role, department_id)
select '00000000-0000-0000-0000-000000000001', ('c5000000-0000-0000-0000-00000000000' || u.n)::uuid, u.role::public.member_role, d.id
from (values (1, 'EXECUTIVE', null), (2, 'DIRECTOR', '피드백A국'), (3, 'MEMBER', '피드백A국'), (4, 'MEMBER', '피드백B국'), (5, 'MEMBER', '피드백C국')) as u (n, role, dept)
left join public.departments d on d.term_id = '00000000-0000-0000-0000-000000000001' and d.name = u.dept;

create temp table ids (name text primary key, id uuid not null);
grant select, insert on ids to authenticated;
insert into ids select substr(name, 4, 1), id from public.departments where name like '피드백_국';
create function pg_temp.d(p text) returns uuid language sql as $$ select id from ids where name = p $$;
create function pg_temp.sees(p text) returns boolean language sql as $$ select exists (select 1 from public.schedules where title = p) $$;
create function pg_temp.sent(p text) returns text language sql security definer as $$
  select coalesce(string_agg(right(n.user_id::text, 1), ' ' order by n.user_id), '')
  from public.notifications n where n.task_id = (select id from ids where name = p) and n.kind = 'TASK_REVIEW' and n.user_id::text like 'c5000000%'
$$;

select is((select count(distinct color)::int from public.departments where name like '피드백_국'), 3, '새 부서 셋은 / 만들 때 / 서로 다른 색을 받는다');

set local role authenticated;
-- 일정: 부서 여러 개
set local request.jwt.claims = '{"sub":"c5000000-0000-0000-0000-000000000002","role":"authenticated"}';
insert into ids select 'ab', (public.create_schedule('00000000-0000-0000-0000-000000000001', null, 'AB 일정', true, null, null,
  '2026-12-03', '2026-12-03', p_audience => 'DEPARTMENT', p_department_ids => array[pg_temp.d('B'), pg_temp.d('A'), pg_temp.d('B')])).id;
select is((select department_ids from public.schedules where title = 'AB 일정'), array[pg_temp.d('B'), pg_temp.d('A')],
  '국장은 / 자기 국이 들어 있으면 / 다른 국도 함께 고르고, 겹친 부서는 한 번만 남는다');
select is((select department_id from public.schedules where title = 'AB 일정'), pg_temp.d('B'), '첫 부서가 / department_id에 / 함께 적힌다');
select throws_ok($$ select public.create_schedule('00000000-0000-0000-0000-000000000001', null, 'BC', true, null, null,
  '2026-12-03', '2026-12-03', p_audience => 'DEPARTMENT', p_department_ids => array[pg_temp.d('B'), pg_temp.d('C')]) $$,
  '42501', null, '국장은 / 자기 국이 빠진 일정을 / 만들 수 없다');
select throws_ok($$ select public.create_schedule('00000000-0000-0000-0000-000000000001', null, '빈 부서', true, null, null,
  '2026-12-03', '2026-12-03', p_audience => 'DEPARTMENT', p_department_ids => '{}') $$,
  '22023', null, '부서 일정은 / 부서를 안 고르면 / 만들 수 없다');
select throws_ok($$ select public.create_schedule('00000000-0000-0000-0000-000000000001', null, '없는 부서', true, null, null,
  '2026-12-03', '2026-12-03', p_audience => 'DEPARTMENT', p_department_ids => array[pg_temp.d('A'), gen_random_uuid()]) $$,
  '22023', null, '없는 부서가 섞이면 / 하나라도 / 만들 수 없다');
select throws_ok($$ select public.update_schedule(pg_temp.d('ab'), 'AB 일정', true, null, null, '2026-12-03', '2026-12-03',
  p_audience => 'DEPARTMENT', p_department_ids => array[pg_temp.d('B')]) $$,
  '42501', null, '국장은 / 자기 국을 뺀 분류로 / 고칠 수 없다');

set local request.jwt.claims = '{"sub":"c5000000-0000-0000-0000-000000000003","role":"authenticated"}';
select ok(pg_temp.sees('AB 일정'), 'A국 국원은 / 함께 고른 일정을 / 본다');
set local request.jwt.claims = '{"sub":"c5000000-0000-0000-0000-000000000004","role":"authenticated"}';
select ok(pg_temp.sees('AB 일정'), 'B국 국원도 / 함께 고른 일정을 / 본다');
set local request.jwt.claims = '{"sub":"c5000000-0000-0000-0000-000000000005","role":"authenticated"}';
select ok(not pg_temp.sees('AB 일정'), '고르지 않은 C국 국원에게는 / 그 일정이 / 보이지 않는다');

-- 부서 색·삭제
set local request.jwt.claims = '{"sub":"c5000000-0000-0000-0000-000000000001","role":"authenticated"}';
insert into ids select 'ca', (public.create_schedule('00000000-0000-0000-0000-000000000001', null, 'CA 일정', true, null, null,
  '2026-12-03', '2026-12-03', p_audience => 'DEPARTMENT', p_department_ids => array[pg_temp.d('C'), pg_temp.d('B')])).id;
select is((public.update_department(pg_temp.d('A'), '피드백A국', null, 'pink')).color, 'pink', '회장단은 / 부서 색을 / 바꿀 수 있다');
select is((public.update_department(pg_temp.d('A'), '피드백A국', null)).color, 'pink', '색을 안 보내면 / 부서 색이 / 그대로 남는다');
select throws_ok($$ select public.update_department(pg_temp.d('A'), '피드백A국', null, 'black') $$, '23514', null, '정해 둔 색이 아니면 / 부서 색으로 / 저장되지 않는다');
select throws_ok($$ select public.delete_department(pg_temp.d('B')) $$, '55000', null, '두 번째로만 쓰인 부서도 / 일정이 있으면 / 지울 수 없다');
set local request.jwt.claims = '{"sub":"c5000000-0000-0000-0000-000000000002","role":"authenticated"}';
select throws_ok($$ select public.update_department(pg_temp.d('A'), '피드백A국', null, 'blue') $$, '42501', null, '국장은 / 부서 색을 / 바꿀 수 없다');

-- 업무 검토 요청 알림(업무는 국장이 만들고 담당 국원이 요청한다)
insert into ids select 't', (public.create_task_with_assignees('00000000-0000-0000-0000-000000000001', pg_temp.d('A'), '검토 시험', '',
  array['c5000000-0000-0000-0000-000000000003']::uuid[])).id;
set local request.jwt.claims = '{"sub":"c5000000-0000-0000-0000-000000000003","role":"authenticated"}';
select public.change_task_status(pg_temp.d('t'), 'IN_PROGRESS');
select is(pg_temp.sent('t'), '', '진행 중으로 바꾸면 / 검토 요청 알림이 / 가지 않는다');
select public.change_task_status(pg_temp.d('t'), 'REVIEW');
select is(pg_temp.sent('t'), '2', '국원이 검토를 요청하면 / 담당 국 국장에게만 / 알림이 간다');
set local request.jwt.claims = '{"sub":"c5000000-0000-0000-0000-000000000002","role":"authenticated"}';
insert into ids select 't2', (public.create_task_with_assignees('00000000-0000-0000-0000-000000000001', pg_temp.d('A'), '국장 업무', '',
  array['c5000000-0000-0000-0000-000000000002']::uuid[])).id;
select public.change_task_status(pg_temp.d('t2'), 'IN_PROGRESS');
select public.change_task_status(pg_temp.d('t2'), 'REVIEW');
select is(pg_temp.sent('t2'), '1', '국장이 자기 업무의 검토를 요청하면 / 본인 대신 / 회장단에게 알림이 간다');

-- 회의록 구분·페이지로 옮기기
insert into ids select 'm', (public.create_meeting('00000000-0000-0000-0000-000000000001', '구분 시험', now(),
  'c5000000-0000-0000-0000-000000000002', '{}', 'ALL_COUNCIL', '{}', '\x0000', '\x00')).id;
select is((select category from public.meeting_minutes where id = pg_temp.d('m')), 'COUNCIL', '새 회의록은 / 구분을 안 고르면 / 학생회다');
select lives_ok($$ select public.set_meeting_category(pg_temp.d('m'), 'UNION') $$, '만든 사람은 / 회의록 구분을 / 바꿀 수 있다');
select is((select category from public.meeting_minutes where id = pg_temp.d('m')), 'UNION', '바꾼 구분이 / 회의록에 / 저장된다');
select throws_ok($$ select public.set_meeting_category(pg_temp.d('m'), 'ETC') $$, '22023', null, '없는 구분은 / 고를 수 / 없다');
set local request.jwt.claims = '{"sub":"c5000000-0000-0000-0000-000000000003","role":"authenticated"}';
select throws_ok($$ select public.set_meeting_category(pg_temp.d('m'), 'OTHER') $$, '42501', null, '볼 수만 있는 국원은 / 회의록 구분을 / 바꿀 수 없다');
select throws_ok($$ select public.move_meeting_to_page(pg_temp.d('m')) $$, '42501', null, '볼 수만 있는 국원은 / 회의록을 / 페이지로 옮길 수 없다');
set local request.jwt.claims = '{"sub":"c5000000-0000-0000-0000-000000000002","role":"authenticated"}';
select lives_ok($$ select public.move_meeting_to_page(pg_temp.d('m')) $$, '만든 사람은 / 회의록을 / 페이지로 옮길 수 있다');
select is((select kind from public.meeting_minutes where id = pg_temp.d('m')), 'PAGE', '옮긴 글은 / 페이지 목록에 / 들어간다');
insert into ids select 'm2', (public.create_meeting('00000000-0000-0000-0000-000000000001', '국장단 회의', now(),
  'c5000000-0000-0000-0000-000000000002', '{}', 'DIRECTORS', '{}', '\x0000', '\x00')).id;
select throws_ok($$ select public.move_meeting_to_page(pg_temp.d('m2')) $$, '55000', null, '국장 이상만 보는 회의록은 / 범위를 바꾸기 전에는 / 페이지로 옮길 수 없다');

select * from finish();
rollback;
