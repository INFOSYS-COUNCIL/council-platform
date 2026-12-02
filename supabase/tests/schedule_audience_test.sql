-- 일정 분류(학생회 전체·회장단·국장단·국별) 열람·생성 권한 테스트
-- 모든 계정은 가짜다. 트랜잭션 끝에 rollback되어 DB에 남지 않는다.
begin;
select plan(15);

insert into public.departments (term_id, name) values
  ('00000000-0000-0000-0000-000000000001', '일정시험A국'),
  ('00000000-0000-0000-0000-000000000001', '일정시험B국');

-- E: 회장단 / D: A국 국장 / M: A국 국원 / M2: B국 국원
insert into auth.users (id, aud, role, email, email_confirmed_at, raw_app_meta_data, raw_user_meta_data)
values
  ('e4300000-0000-0000-0000-000000000001', 'authenticated', 'authenticated', 'test.sa.e@hanyang.ac.kr', now(), '{"provider":"google"}', '{}'),
  ('d4300000-0000-0000-0000-000000000001', 'authenticated', 'authenticated', 'test.sa.d@hanyang.ac.kr', now(), '{"provider":"google"}', '{}'),
  ('a4300000-0000-0000-0000-000000000001', 'authenticated', 'authenticated', 'test.sa.m@hanyang.ac.kr', now(), '{"provider":"google"}', '{}'),
  ('a4300000-0000-0000-0000-000000000002', 'authenticated', 'authenticated', 'test.sa.m2@hanyang.ac.kr', now(), '{"provider":"google"}', '{}');

insert into public.memberships (term_id, user_id, role, department_id)
select '00000000-0000-0000-0000-000000000001', u.user_id, u.role::public.member_role, d.id
from (values
  ('e4300000-0000-0000-0000-000000000001'::uuid, 'EXECUTIVE', null),
  ('d4300000-0000-0000-0000-000000000001'::uuid, 'DIRECTOR', '일정시험A국'),
  ('a4300000-0000-0000-0000-000000000001'::uuid, 'MEMBER', '일정시험A국'),
  ('a4300000-0000-0000-0000-000000000002'::uuid, 'MEMBER', '일정시험B국')
) as u (user_id, role, dept)
left join public.departments d on d.term_id = '00000000-0000-0000-0000-000000000001' and d.name = u.dept;

create temp table ids (name text primary key, id uuid not null);
grant select, insert on ids to authenticated;
insert into ids select case name when '일정시험A국' then 'A' else 'B' end, id from public.departments where name in ('일정시험A국', '일정시험B국');

-- 이 테스트가 만든 일정만 센다
create function pg_temp.mine() returns text language sql as $$
  select coalesce(string_agg(title, ',' order by title), '') from public.schedules where title like '분류시험-%'
$$;

set local role authenticated;
set local request.jwt.claims = '{"sub":"e4300000-0000-0000-0000-000000000001","role":"authenticated"}';

select lives_ok(
  $$ select public.create_schedule('00000000-0000-0000-0000-000000000001', null, '분류시험-회장단', true,
       null, null, '2026-12-03', '2026-12-03', p_audience => 'EXECUTIVE') $$,
  '회장단은 / 회장단 일정을 / 만들 수 있다');
select lives_ok(
  $$ select public.create_schedule('00000000-0000-0000-0000-000000000001', null, '분류시험-B국', true,
       null, null, '2026-12-03', '2026-12-03', p_audience => 'DEPARTMENT', p_department_id => (select id from ids where name = 'B')) $$,
  '회장단은 / 어느 국의 일정이든 / 만들 수 있다');
select lives_ok(
  $$ select public.create_schedule('00000000-0000-0000-0000-000000000001', null, '분류시험-전체', true,
       null, null, '2026-12-03', '2026-12-03') $$,
  '분류를 안 적으면 / 학생회 전체 일정으로 / 만들어진다');
select throws_ok(
  $$ select public.create_schedule('00000000-0000-0000-0000-000000000001', null, '분류시험-잘못', true,
       null, null, '2026-12-03', '2026-12-03', p_audience => 'COUNCIL', p_department_id => (select id from ids where name = 'A')) $$,
  '23514', null, '학생회 전체 일정에 / 국을 함께 / 적을 수 없다');

set local request.jwt.claims = '{"sub":"d4300000-0000-0000-0000-000000000001","role":"authenticated"}';
insert into ids select 'sch', (public.create_schedule('00000000-0000-0000-0000-000000000001', null, '분류시험-A국', true,
  null, null, '2026-12-03', '2026-12-03', p_audience => 'DEPARTMENT', p_department_id => (select id from ids where name = 'A'))).id;
select lives_ok(
  $$ select public.create_schedule('00000000-0000-0000-0000-000000000001', null, '분류시험-국장단', true,
       null, null, '2026-12-03', '2026-12-03', p_audience => 'DIRECTOR') $$,
  '국장은 / 국장단 일정을 / 만들 수 있다');
select throws_ok(
  $$ select public.create_schedule('00000000-0000-0000-0000-000000000001', null, '분류시험-남의국', true,
       null, null, '2026-12-03', '2026-12-03', p_audience => 'DEPARTMENT', p_department_id => (select id from ids where name = 'B')) $$,
  '42501', null, '국장은 / 다른 국 일정을 / 만들 수 없다');
select throws_ok(
  $$ select public.create_schedule('00000000-0000-0000-0000-000000000001', null, '분류시험-국장이 회장단', true,
       null, null, '2026-12-03', '2026-12-03', p_audience => 'EXECUTIVE') $$,
  '42501', null, '국장은 / 회장단 일정을 / 만들 수 없다');
select throws_ok(
  $$ select public.update_schedule((select id from ids where name = 'sch'), '분류시험-A국', true, null, null,
       '2026-12-03', '2026-12-03', p_audience => 'EXECUTIVE') $$,
  '42501', null, '국장은 / 자기 일정도 회장단 분류로 / 옮길 수 없다');
select is(
  (public.update_schedule((select id from ids where name = 'sch'), '분류시험-A국', true, null, null, '2026-12-04', '2026-12-04')).audience,
  'DEPARTMENT', '분류를 안 보내고 고치면 / 분류가 / 그대로 남는다');
select is(pg_temp.mine(), '분류시험-A국,분류시험-국장단,분류시험-전체', '국장은 / 전체·국장단·자기 국 일정만 / 본다');

set local request.jwt.claims = '{"sub":"a4300000-0000-0000-0000-000000000001","role":"authenticated"}';
select is(pg_temp.mine(), '분류시험-A국,분류시험-전체', '국원은 / 국장단 일정 없이 전체와 자기 국 일정만 / 본다');

set local request.jwt.claims = '{"sub":"a4300000-0000-0000-0000-000000000002","role":"authenticated"}';
select is(pg_temp.mine(), '분류시험-B국,분류시험-전체', '다른 국 국원에게는 / A국 일정이 / 보이지 않는다');
select throws_ok(
  $$ select public.delete_schedule((select id from ids where name = 'sch')) $$,
  '42501', '일정을 찾을 수 없습니다.', '볼 수 없는 일정은 / 주소(id)를 알아도 / 지울 수 없다');

set local request.jwt.claims = '{"sub":"e4300000-0000-0000-0000-000000000001","role":"authenticated"}';
select is(pg_temp.mine(), '분류시험-A국,분류시험-B국,분류시험-국장단,분류시험-전체,분류시험-회장단', '회장단은 / 모든 분류의 일정을 / 본다');
select is(
  (public.update_schedule((select id from ids where name = 'sch'), '분류시험-A국', true, null, null,
     '2026-12-04', '2026-12-04', p_audience => 'COUNCIL')).department_id,
  null, '회장단이 학생회 전체로 옮기면 / 국 표시가 / 지워진다');

select * from finish();
rollback;
