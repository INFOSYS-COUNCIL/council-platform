-- 부서 계보: 이름을 바꿔도 기수·모집을 넘어 같은 국으로 이어진다. 가짜 계정만 쓰고 rollback한다.
begin;
select plan(5);

insert into auth.users (id, aud, role, email, email_confirmed_at, raw_app_meta_data, raw_user_meta_data)
values
  ('e9950000-0000-0000-0000-000000000001', 'authenticated', 'authenticated', 'test.dl.e@hanyang.ac.kr', now(), '{"provider":"google"}', '{}'),
  ('d9950000-0000-0000-0000-000000000001', 'authenticated', 'authenticated', 'test.dl.d@hanyang.ac.kr', now(), '{"provider":"google"}', '{}');
insert into public.memberships (term_id, user_id, role, department_id)
values
  ('00000000-0000-0000-0000-000000000001', 'e9950000-0000-0000-0000-000000000001', 'EXECUTIVE', null),
  ('00000000-0000-0000-0000-000000000001', 'd9950000-0000-0000-0000-000000000001', 'DIRECTOR',
    (select id from public.departments where term_id = '00000000-0000-0000-0000-000000000001' and name = '사무국'));

select is(
  (select count(distinct lineage_id)::int from public.departments where name = '사무국'), 1,
  '이미 있던 같은 이름 부서는 / 기수가 달라도 / 한 계보다');

create temp table ids (k text primary key, id uuid) on commit drop;
grant all on ids to authenticated;

set local role authenticated;
set local request.jwt.claims = '{"sub":"e9950000-0000-0000-0000-000000000001","role":"authenticated"}';
insert into ids values ('r', public.save_recruitment(null, '00000000-0000-0000-0000-000000000001',
  '가짜 계보 모집', '', now() - interval '3 day', now() + interval '3 day'));
select public.import_recruitment_departments((select id from ids where k = 'r'), '00000000-0000-0000-0000-000000000001');
select is(
  (select rd.department_lineage_id from public.recruitment_departments rd
   where rd.recruitment_id = (select id from ids where k = 'r') and rd.name = '사무국'),
  (select lineage_id from public.departments where term_id = '00000000-0000-0000-0000-000000000001' and name = '사무국'),
  '불러온 모집 국은 / 부서 계보를 / 기억한다');

-- 공고를 만든 뒤 부서 이름을 바꾼다
reset role;
update public.departments set name = '가짜 총무국'
where term_id = '00000000-0000-0000-0000-000000000001' and name = '사무국';
set local role authenticated;

set local request.jwt.claims = '{"sub":"d9950000-0000-0000-0000-000000000001","role":"authenticated"}';
select ok(private.can_interview((select id from ids where k = 'r')),
  '이름이 바뀐 국의 국장도 / 계보로 / 면접관이 된다');

reset role;
select throws_ok($$ insert into public.departments (term_id, name, lineage_id)
  select term_id, '가짜 중복', lineage_id from public.departments
  where term_id = '00000000-0000-0000-0000-000000000001' and name = '가짜 총무국' $$,
  '23505', null, '한 기수에 / 같은 계보 부서는 / 하나뿐이다');
select isnt(
  (select lineage_id from public.departments where term_id = '00000000-0000-0000-0000-000000000001' and name = '가짜 총무국'),
  (select lineage_id from public.departments where term_id = '00000000-0000-0000-0000-000000000001' and name = '재무국'),
  '다른 이름 부서는 / 다른 / 계보다');

select * from finish();
rollback;
