-- 차기 회장단: 다음 기수 회장단으로 등록되어 로그인하면 지금 기수 회장단 권한을 쓰지만,
-- 지금 기수 소속 행은 없고(조직도·명단에 안 나옴) 기수 넘기기는 못 한다. 가짜 계정만 쓰고 rollback한다.
begin;
select plan(7);

insert into auth.users (id, aud, role, email, email_confirmed_at, raw_app_meta_data, raw_user_meta_data)
values
  ('e9940000-0000-0000-0000-000000000001', 'authenticated', 'authenticated', 'test.sx.e@hanyang.ac.kr', now(), '{"provider":"google"}', '{}'),
  ('b9940000-0000-0000-0000-000000000001', 'authenticated', 'authenticated', 'test.sx.n@hanyang.ac.kr', now(), '{"provider":"google"}', '{}'),
  ('d9940000-0000-0000-0000-000000000001', 'authenticated', 'authenticated', 'test.sx.d@hanyang.ac.kr', now(), '{"provider":"google"}', '{}');
insert into public.memberships (term_id, user_id, role, department_id)
values
  ('00000000-0000-0000-0000-000000000001', 'e9940000-0000-0000-0000-000000000001', 'EXECUTIVE', null),
  ('00000000-0000-0000-0000-000000000001', 'd9940000-0000-0000-0000-000000000001', 'DIRECTOR',
    (select id from public.departments where term_id = '00000000-0000-0000-0000-000000000001' and name = '사무국'));

set local role authenticated;
set local request.jwt.claims = '{"sub":"e9940000-0000-0000-0000-000000000001","role":"authenticated"}';
select public.prepare_next_term('가짜 차기 기수');
select public.add_next_executive('test.sx.n@hanyang.ac.kr');
select public.add_next_executive('test.sx.d@hanyang.ac.kr');

-- 차기 회장이 로그인한다(다음 기수 소속이 생긴다)
set local request.jwt.claims = '{"sub":"b9940000-0000-0000-0000-000000000001","role":"authenticated"}';
select public.activate_membership();
select ok(private.is_executive(private.active_term_id()), '차기 회장단은 / 지금 기수 회장단 권한을 / 쓴다');
select ok(private.can_manage_recruitments(), '차기 회장단은 / 모집 관리도 / 한다');
select is((select count(*)::int from public.memberships where term_id = private.active_term_id() and user_id = 'b9940000-0000-0000-0000-000000000001'),
  0, '지금 기수 소속 행이 없어 / 조직도·명단에 / 나오지 않는다');
select throws_ok($$ select public.set_term_transition_approval(true) $$, '42501', '현재 기수 회장단만 할 수 있습니다.',
  '차기 회장단은 / 기수 넘기기에 / 스스로 동의할 수 없다');
select throws_ok($$ select public.add_next_executive('test.sx.x@hanyang.ac.kr') $$, '42501', null,
  '차기 회장단은 / 차기 명단을 / 바꿀 수 없다');

-- 지금 국장이 차기 회장으로 등록되면 소속은 국장 그대로, 권한은 회장단
set local request.jwt.claims = '{"sub":"d9940000-0000-0000-0000-000000000001","role":"authenticated"}';
select public.activate_membership();
select is(private.member_role(private.active_term_id()), 'EXECUTIVE'::public.member_role, '차기 회장이 된 국장은 / 회장단 권한을 / 쓴다');
select is((select role from public.memberships where term_id = private.active_term_id() and user_id = 'd9940000-0000-0000-0000-000000000001'),
  'DIRECTOR'::public.member_role, '그 사람의 지금 기수 소속은 / 국장 그대로다');

select * from finish();
rollback;
