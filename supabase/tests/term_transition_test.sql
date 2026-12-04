-- 기수 넘기기: 준비·차기 회장단·전원 동의·넘기기 권한과 결과 테스트
-- 모든 계정과 값은 가짜다. 트랜잭션 끝에 rollback되어 DB에 남지 않는다.
begin;
select plan(19);

-- E1, E2: 현재 회장단 / D: 국장 / N: 차기 회장으로 등록할 (이미 가입한) 사람
insert into auth.users (id, aud, role, email, email_confirmed_at, raw_app_meta_data, raw_user_meta_data)
values
  ('e5500000-0000-0000-0000-000000000001', 'authenticated', 'authenticated', 'test.tt.e1@hanyang.ac.kr', now(), '{"provider":"google"}', '{}'),
  ('e5500000-0000-0000-0000-000000000002', 'authenticated', 'authenticated', 'test.tt.e2@hanyang.ac.kr', now(), '{"provider":"google"}', '{}'),
  ('d5500000-0000-0000-0000-000000000001', 'authenticated', 'authenticated', 'test.tt.d@hanyang.ac.kr', now(), '{"provider":"google"}', '{}'),
  ('b5500000-0000-0000-0000-000000000001', 'authenticated', 'authenticated', 'test.tt.n@hanyang.ac.kr', now(), '{"provider":"google"}', '{}');

-- 다른 테스트 데이터의 회장단이 있으면 동의 조건이 달라지므로 이 테스트의 회장단만 남긴다(rollback된다)
update public.memberships set is_active = false, left_at = now()
where term_id = '00000000-0000-0000-0000-000000000001' and role = 'EXECUTIVE' and is_active;

insert into public.memberships (term_id, user_id, role, department_id)
select '00000000-0000-0000-0000-000000000001', u.user_id, u.role::public.member_role,
  case when u.role = 'DIRECTOR' then (select id from public.departments where term_id = '00000000-0000-0000-0000-000000000001' order by sort_order limit 1) end
from (values
  ('e5500000-0000-0000-0000-000000000001'::uuid, 'EXECUTIVE'),
  ('e5500000-0000-0000-0000-000000000002'::uuid, 'EXECUTIVE'),
  ('d5500000-0000-0000-0000-000000000001'::uuid, 'DIRECTOR')
) as u (user_id, role);

update public.terms set generation = 17 where id = '00000000-0000-0000-0000-000000000001';

-- 처리 안 된 건의 하나(담당 국·담당자 있음), 끝난 건의 하나
insert into public.suggestions (id, term_id, title, content, status, assigned_department_id, assigned_user_id)
values
  ('a5500000-0000-0000-0000-000000000001', '00000000-0000-0000-0000-000000000001', '가짜 건의', '가짜 내용', 'IN_REVIEW',
   (select id from public.departments where term_id = '00000000-0000-0000-0000-000000000001' order by sort_order limit 1),
   'd5500000-0000-0000-0000-000000000001'),
  ('a5500000-0000-0000-0000-000000000002', '00000000-0000-0000-0000-000000000001', '가짜 건의 2', '가짜 내용', 'RESOLVED', null, null);

set local role authenticated;

-- 국장은 준비할 수 없다
set local request.jwt.claims = '{"sub":"d5500000-0000-0000-0000-000000000001","role":"authenticated"}';
select throws_ok($$ select public.prepare_next_term('가짜 다음 기수') $$,
  '42501', '현재 기수 회장단만 할 수 있습니다.', '국장은 / 다음 기수를 / 준비할 수 없다');

set local request.jwt.claims = '{"sub":"e5500000-0000-0000-0000-000000000001","role":"authenticated"}';
select lives_ok($$ select public.prepare_next_term('가짜 다음 기수') $$, '회장단은 / 다음 기수를 / 준비한다');
select is((public.term_transition_preview() -> 'next' ->> 'generation')::int, 18, '기수 번호는 / 지금 번호 + 1로 / 정해진다');
select hasnt_function('public', 'prepare_next_term', array['text', 'integer'], '기수 번호를 / 직접 고르는 함수는 / 없다');
select throws_ok($$ select public.set_term_transition_approval(true) $$,
  '55000', '차기 회장단을 한 명 이상 등록한 뒤 동의할 수 있습니다.', '차기 회장단이 없으면 / 동의할 수 / 없다');
select throws_ok($$ select public.add_next_executive('someone@example.com') $$,
  '22023', '학교 이메일(@hanyang.ac.kr)을 입력해 주세요.', '학교 이메일이 아니면 / 차기 회장단으로 / 등록할 수 없다');
select lives_ok($$ select public.add_next_executive(' Test.TT.N@hanyang.ac.kr ') $$, '차기 회장을 / 이메일로 / 등록한다');
select lives_ok($$ select public.set_term_transition_approval(true) $$, '회장단 한 명이 / 동의한다');
select throws_ok($$ select public.transition_term('가짜 다음 기수') $$,
  '55000', '현재 회장단 전원이 동의해야 넘길 수 있습니다.', '한 명이라도 동의하지 않으면 / 넘길 수 / 없다');

set local request.jwt.claims = '{"sub":"e5500000-0000-0000-0000-000000000002","role":"authenticated"}';
select public.set_term_transition_approval(true);
select public.add_next_executive('test.tt.n2@hanyang.ac.kr');
select is((select count(*)::int from public.term_transition_approvals), 0, '차기 회장단 명단이 바뀌면 / 받은 동의가 / 모두 지워진다');
select public.remove_next_executive((select (e ->> 'id')::uuid from jsonb_array_elements(public.term_transition_preview() -> 'next_executives') e where e ->> 'email' = 'test.tt.n2@hanyang.ac.kr'));
select public.set_term_transition_approval(true);

set local request.jwt.claims = '{"sub":"e5500000-0000-0000-0000-000000000001","role":"authenticated"}';
select public.set_term_transition_approval(true);
select is((public.term_transition_preview() ->> 'open_suggestions')::int >= 1, true, '미리보기에 / 옮겨질 건의 수가 / 나온다');
select throws_ok($$ select public.transition_term('틀린 이름') $$,
  '22023', '확인을 위해 다음 기수 이름을 정확히 입력해 주세요.', '확인 이름이 틀리면 / 넘기지 / 않는다');
select lives_ok($$ select public.transition_term('가짜 다음 기수') $$, '전원이 동의하면 / 회장단이 / 넘긴다');

reset role;
select is((select status::text from public.terms where id = '00000000-0000-0000-0000-000000000001'), 'CLOSED', '이전 기수는 / 닫힌다');
select is((select status::text from public.terms where name = '가짜 다음 기수'), 'ACTIVE', '새 기수가 / 진행 중이 / 된다');
select is(
  (select row(t.name, s.assigned_department_id, s.assigned_user_id)::text
   from public.suggestions s join public.terms t on t.id = s.term_id where s.id = 'a5500000-0000-0000-0000-000000000001'),
  row('가짜 다음 기수', null::uuid, null::uuid)::text,
  '처리 안 된 건의는 / 새 기수로 옮겨지고 / 같은 이름 국이 없으면 담당이 비워진다');
select is((select term_id from public.suggestions where id = 'a5500000-0000-0000-0000-000000000002'),
  '00000000-0000-0000-0000-000000000001'::uuid, '끝난 건의는 / 이전 기수에 / 남는다');
select is(
  (select role::text from public.memberships m join public.terms t on t.id = m.term_id
   where t.name = '가짜 다음 기수' and m.user_id = 'b5500000-0000-0000-0000-000000000001' and m.is_active),
  'EXECUTIVE', '이미 가입한 차기 회장은 / 바로 새 기수 회장단이 / 된다');
select is(
  (select row(s.council_generation, l.moved_suggestions >= 1, l.from_generation, l.to_generation)::text
   from public.site_settings s, public.term_transitions l where s.id),
  row(18, true, 17, 18)::text, '"제 N대" 번호가 바뀌고 / 넘긴 이력이 / 남는다');

select * from finish();
rollback;
