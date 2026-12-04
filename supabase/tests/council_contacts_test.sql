-- 학생회 연락망: 현 회장단만 기수별로 쓰고 본다
-- 모든 계정과 값은 가짜다. 트랜잭션 끝에 rollback되어 DB에 남지 않는다.
begin;
select plan(8);

-- E: 회장단 / D: 국장
insert into auth.users (id, aud, role, email, email_confirmed_at, raw_app_meta_data, raw_user_meta_data)
values
  ('e7700000-0000-0000-0000-000000000001', 'authenticated', 'authenticated', 'test.cc.e@hanyang.ac.kr', now(), '{"provider":"google"}', '{}'),
  ('d7700000-0000-0000-0000-000000000001', 'authenticated', 'authenticated', 'test.cc.d@hanyang.ac.kr', now(), '{"provider":"google"}', '{}');

insert into public.memberships (term_id, user_id, role, department_id)
select '00000000-0000-0000-0000-000000000001', u.user_id, u.role::public.member_role,
  case when u.role = 'DIRECTOR' then (select id from public.departments where term_id = '00000000-0000-0000-0000-000000000001' order by sort_order limit 1) end
from (values
  ('e7700000-0000-0000-0000-000000000001'::uuid, 'EXECUTIVE'),
  ('d7700000-0000-0000-0000-000000000001'::uuid, 'DIRECTOR')
) as u (user_id, role);

set local role authenticated;
set local request.jwt.claims = '{"sub":"e7700000-0000-0000-0000-000000000001","role":"authenticated"}';

select lives_ok($$
  insert into public.council_contacts (term_id, name, department, position, phone, email)
  values ('00000000-0000-0000-0000-000000000001', '가짜사람', '사무국', '국장', '010-1111-2222', 'fake@hanyang.ac.kr') $$,
  '회장단은 / 지금 기수 연락처를 / 등록한다');
select lives_ok($$
  insert into public.council_contacts (term_id, name) values ('00000000-0000-0000-0000-000000000002', '가짜 지난 사람') $$,
  '회장단은 / 지난 기수 연락처도 / 등록한다');
select throws_ok($$
  insert into public.council_contacts (term_id, name, phone) values ('00000000-0000-0000-0000-000000000001', '가짜', '1234') $$,
  '23514', null, '전화번호 형식이 틀리면 / 저장되지 / 않는다');
select is((select count(*)::int from public.terms where id = '00000000-0000-0000-0000-000000000002'), 1,
  '회장단은 / 지난 기수 이름을 / 본다');
select lives_ok($$ update public.council_contacts set memo = '가짜 메모' where name = '가짜사람' $$, '회장단은 / 연락처를 / 고친다');

set local request.jwt.claims = '{"sub":"d7700000-0000-0000-0000-000000000001","role":"authenticated"}';
select is((select count(*)::int from public.council_contacts where name like '가짜%'), 0, '국장은 / 연락망을 / 보지 못한다');
select throws_ok($$
  insert into public.council_contacts (term_id, name) values ('00000000-0000-0000-0000-000000000001', '가짜') $$,
  '42501', null, '국장은 / 연락처를 / 등록하지 못한다');

set local request.jwt.claims = '{"sub":"e7700000-0000-0000-0000-000000000001","role":"authenticated"}';
delete from public.council_contacts where name = '가짜 지난 사람';
select is((select count(*)::int from public.council_contacts where name like '가짜%'), 1, '회장단은 / 연락처를 / 지운다');

select * from finish();
rollback;
