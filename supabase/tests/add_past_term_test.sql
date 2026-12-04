-- 지난 기수 추가: 현 회장단만, 지금 기수보다 작은 번호, 겹치지 않게, 닫힌 기수로
-- 모든 계정과 값은 가짜다. 트랜잭션 끝에 rollback되어 DB에 남지 않는다.
begin;
select plan(7);

insert into auth.users (id, aud, role, email, email_confirmed_at, raw_app_meta_data, raw_user_meta_data)
values
  ('e8800000-0000-0000-0000-000000000001', 'authenticated', 'authenticated', 'test.pt.e@hanyang.ac.kr', now(), '{"provider":"google"}', '{}'),
  ('d8800000-0000-0000-0000-000000000001', 'authenticated', 'authenticated', 'test.pt.d@hanyang.ac.kr', now(), '{"provider":"google"}', '{}');
insert into public.memberships (term_id, user_id, role, department_id)
select '00000000-0000-0000-0000-000000000001', u.user_id, u.role::public.member_role,
  case when u.role = 'DIRECTOR' then (select id from public.departments where term_id = '00000000-0000-0000-0000-000000000001' order by sort_order limit 1) end
from (values
  ('e8800000-0000-0000-0000-000000000001'::uuid, 'EXECUTIVE'),
  ('d8800000-0000-0000-0000-000000000001'::uuid, 'DIRECTOR')
) as u (user_id, role);
update public.terms set generation = 17 where id = '00000000-0000-0000-0000-000000000001';

set local role authenticated;
set local request.jwt.claims = '{"sub":"d8800000-0000-0000-0000-000000000001","role":"authenticated"}';
select throws_ok($$ select public.add_past_term('가짜 지난 기수', 10) $$,
  '42501', '현재 기수 회장단만 지난 기수를 추가할 수 있습니다.', '국장은 / 지난 기수를 / 추가할 수 없다');

set local request.jwt.claims = '{"sub":"e8800000-0000-0000-0000-000000000001","role":"authenticated"}';
select throws_ok($$ select public.add_past_term('가짜 지난 기수', 17) $$,
  '22023', '지난 기수 번호는 지금 기수(제 17대)보다 작아야 합니다.', '지금 번호 이상이면 / 추가되지 / 않는다');
select lives_ok($$ select public.add_past_term(' 가짜 지난 기수 ', 10) $$, '회장단은 / 지난 기수를 / 추가한다');
select is(
  (select row(status, generation)::text from public.terms where name = '가짜 지난 기수'),
  row('CLOSED'::public.term_status, 10)::text, '추가한 기수는 / 이미 끝난 기수로 / 만들어진다');
select throws_ok($$ select public.add_past_term('가짜 다른 이름', 10) $$,
  '23505', '같은 이름이나 번호의 기수가 이미 있습니다.', '같은 번호는 / 다시 / 추가할 수 없다');
select throws_ok($$ select public.add_past_term('가짜 지난 기수', 9) $$,
  '23505', '같은 이름이나 번호의 기수가 이미 있습니다.', '같은 이름은 / 다시 / 추가할 수 없다');
select lives_ok($$
  insert into public.council_contacts (term_id, name) select id, '가짜' from public.terms where name = '가짜 지난 기수' $$,
  '추가한 기수에 / 연락처를 / 등록할 수 있다');

select * from finish();
rollback;
