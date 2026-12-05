-- 학생회 모집: 공고 → 지원 → 열람 권한(회장단·열람자·국장) → 결과 → 공개 → 명단 등록
-- 모든 계정과 값은 가짜다. 트랜잭션 끝에 rollback되어 DB에 남지 않는다.
begin;
select plan(36);

insert into auth.users (id, aud, role, email, email_confirmed_at, raw_app_meta_data, raw_user_meta_data)
values
  ('e9900000-0000-0000-0000-000000000001', 'authenticated', 'authenticated', 'test.rc.e@hanyang.ac.kr', now(), '{"provider":"google"}', '{}'),
  ('d9900000-0000-0000-0000-000000000001', 'authenticated', 'authenticated', 'test.rc.d@hanyang.ac.kr', now(), '{"provider":"google"}', '{}'),
  ('d9900000-0000-0000-0000-000000000002', 'authenticated', 'authenticated', 'test.rc.d2@hanyang.ac.kr', now(), '{"provider":"google"}', '{}'),
  ('c9900000-0000-0000-0000-000000000001', 'authenticated', 'authenticated', 'test.rc.v@hanyang.ac.kr', now(), '{"provider":"google"}', '{}'),
  ('b9900000-0000-0000-0000-000000000001', 'authenticated', 'authenticated', 'test.rc.s1@hanyang.ac.kr', now(), '{"provider":"google"}', '{}'),
  ('b9900000-0000-0000-0000-000000000002', 'authenticated', 'authenticated', 'test.rc.s2@hanyang.ac.kr', now(), '{"provider":"google"}', '{}');
insert into public.memberships (term_id, user_id, role, department_id)
select '00000000-0000-0000-0000-000000000001', u.user_id, u.role::public.member_role,
  (select id from public.departments where term_id = '00000000-0000-0000-0000-000000000001' and name = u.dept)
from (values
  ('e9900000-0000-0000-0000-000000000001'::uuid, 'EXECUTIVE', null),
  ('d9900000-0000-0000-0000-000000000001'::uuid, 'DIRECTOR', '사무국'),
  ('d9900000-0000-0000-0000-000000000002'::uuid, 'DIRECTOR', '생활복지국'),
  ('c9900000-0000-0000-0000-000000000001'::uuid, 'MEMBER', '재무국')
) as u (user_id, role, dept);
insert into public.profile_private (user_id, student_no, phone, consent_version)
values ('b9900000-0000-0000-0000-000000000001', '2026000001', '010-0000-0001', 'test');

create temp table ids (k text primary key, id uuid) on commit drop;
grant all on ids to authenticated;

-- 회장단이 공고를 만든다(사무국·재무국·홍보국, 필수 질문 하나·링크 질문 하나)
set local role authenticated;
set local request.jwt.claims = '{"sub":"e9900000-0000-0000-0000-000000000001","role":"authenticated"}';
insert into ids values ('r', public.save_recruitment(null, '00000000-0000-0000-0000-000000000001',
  '가짜 모집', '', now() - interval '1 day', now() + interval '1 day'));
insert into ids select '사무국', public.save_recruitment_department((select id from ids where k = 'r'), null, '사무국', '', 1);
insert into ids select '재무국', public.save_recruitment_department((select id from ids where k = 'r'), null, '재무국', '', 2);
insert into ids select '홍보국', public.save_recruitment_department((select id from ids where k = 'r'), null, '홍보국', '', 3);
insert into ids select 'q1', public.save_recruitment_question((select id from ids where k = 'r'), null, '지원 동기', '', 'LONG', true, 100, null);
insert into ids select 'q2', public.save_recruitment_question((select id from ids where k = 'r'), null, '포트폴리오', '', 'LINK', false, 200, null);
insert into ids select 'q3', public.save_recruitment_question((select id from ids where k = 'r'), null, '가능한 요일', '', 'MULTI', false, 1000,
  array[' 월 ', '화', '', '월', '수']);
select is((select options from public.recruitment_questions where id = (select id from ids where k = 'q3')),
  array['월', '화', '수'], '선택지는 / 공백·빈칸·중복을 걸러 / 순서대로 둔다');
select throws_ok($$ select public.save_recruitment_question((select id from ids where k = 'r'), null, '빈 객관식', '', 'SINGLE', true, 1000, '{}') $$,
  '22023', '선택지를 1~20개 입력해 주세요.', '객관식은 / 선택지가 / 있어야 한다');
select public.reorder_recruitment_questions(array(select id from ids where k in ('q1', 'q3', 'q2') order by array_position(array['q1', 'q3', 'q2'], k)));
select is(array(select label from public.recruitment_questions where recruitment_id = (select id from ids where k = 'r') order by sort_order),
  array['지원 동기', '가능한 요일', '포트폴리오'], '질문을 / 끌어 놓은 순서대로 / 저장한다');
select throws_ok($$ select public.reorder_recruitment_questions(array(select id from ids where k in ('q1', 'q2'))) $$,
  '40001', '목록이 바뀌었습니다. 새로 고친 뒤 다시 옮겨 주세요.', '순서 저장은 / 목록 일부만 보내면 / 막는다');
insert into ids select 'last_dept', id from public.departments
  where term_id = '00000000-0000-0000-0000-000000000001' order by sort_order desc, id limit 1;
select public.reorder_departments(array(select id from public.departments
  where term_id = '00000000-0000-0000-0000-000000000001' order by sort_order desc, id));
select is((select id from public.departments where term_id = '00000000-0000-0000-0000-000000000001' order by sort_order limit 1),
  (select id from ids where k = 'last_dept'), '부서 순서를 / 회장단이 / 끌어 놓은 대로 바꾼다');
select throws_ok($$ select public.save_recruitment_department((select id from ids where k = 'r'), null, '사무국', '', 9) $$,
  '23505', '같은 이름의 모집 국이 이미 있습니다.', '같은 이름 국은 / 두 번 / 넣을 수 없다');

-- 불러오기: 기수 부서 중 없는 이름만(생활복지국), 지난 공고의 질문은 새 공고로
select is(public.import_recruitment_departments((select id from ids where k = 'r'), '00000000-0000-0000-0000-000000000001'),
  1, '기수 부서를 불러오면 / 이미 있는 국은 / 건너뛴다');
insert into ids values ('r2', public.save_recruitment(null, '00000000-0000-0000-0000-000000000001',
  '가짜 다음 모집', '', now() + interval '1 day', now() + interval '2 day'));
select is(public.import_recruitment_questions((select id from ids where k = 'r2'), (select id from ids where k = 'r')),
  3, '지난 공고의 / 질문을 / 불러온다');
select is(public.import_recruitment_questions((select id from ids where k = 'r2'), (select id from ids where k = 'r')),
  0, '같은 질문은 / 두 번 / 불러오지 않는다');

-- 게시 전에는 학생에게 보이지 않는다
set local request.jwt.claims = '{"sub":"b9900000-0000-0000-0000-000000000001","role":"authenticated"}';
select is((select count(*)::int from public.recruitments where title = '가짜 모집'), 0, '작성 중 공고는 / 학생에게 / 보이지 않는다');
select throws_ok($$ select public.submit_recruitment_application((select id from ids where k = 'r'),
  array[(select id from ids where k = '사무국')], '{}') $$,
  '55000', '접수 중인 모집이 아닙니다.', '게시 전에는 / 지원할 수 / 없다');

set local request.jwt.claims = '{"sub":"d9900000-0000-0000-0000-000000000001","role":"authenticated"}';
select throws_ok($$ select public.set_recruitment_status((select id from ids where k = 'r'), 'publish') $$,
  '42501', '회장단만 모집을 관리할 수 있습니다.', '국장은 / 공고를 / 게시할 수 없다');
set local request.jwt.claims = '{"sub":"e9900000-0000-0000-0000-000000000001","role":"authenticated"}';
select lives_ok($$ select public.set_recruitment_status((select id from ids where k = 'r'), 'publish') $$, '회장단은 / 공고를 / 게시한다');

-- 지원
set local request.jwt.claims = '{"sub":"b9900000-0000-0000-0000-000000000002","role":"authenticated"}';
select throws_ok($$ select public.submit_recruitment_application((select id from ids where k = 'r'),
  array[(select id from ids where k = '사무국')], '{}') $$,
  '55000', '먼저 내 정보(이름·학번·전화번호)를 입력해 주세요.', '내 정보가 없으면 / 지원할 수 / 없다');
set local request.jwt.claims = '{"sub":"b9900000-0000-0000-0000-000000000001","role":"authenticated"}';
select throws_ok($$ select public.submit_recruitment_application((select id from ids where k = 'r'),
  array[(select id from ids where k = '사무국'), (select id from ids where k = '사무국')],
  jsonb_build_object((select id from ids where k = 'q1')::text, '열심히')) $$,
  '22023', '1지망을 고르고, 2지망은 1지망과 다른 국으로 골라 주세요.', '1·2지망이 같으면 / 막힌다');
select throws_ok($$ select public.submit_recruitment_application((select id from ids where k = 'r'),
  array[(select id from ids where k = '사무국')], '{}') $$,
  '22023', '"지원 동기"에 답해 주세요.', '필수 질문에 답하지 않으면 / 막힌다');
select throws_ok($$ select public.submit_recruitment_application((select id from ids where k = 'r'),
  array[(select id from ids where k = '사무국')],
  jsonb_build_object((select id from ids where k = 'q1')::text, '열심히', (select id from ids where k = 'q2')::text, 'javascript:1')) $$,
  '22023', '"포트폴리오"에는 http:// 또는 https://로 시작하는 주소를 넣어 주세요.', '링크 질문은 / http 주소만 / 받는다');
select throws_ok($$ select public.submit_recruitment_application((select id from ids where k = 'r'),
  array[(select id from ids where k = '사무국')],
  jsonb_build_object((select id from ids where k = 'q1')::text, '열심히', (select id from ids where k = 'q3')::text, '월' || chr(10) || '금')) $$,
  '22023', '"가능한 요일"의 선택지에서 골라 주세요.', '체크박스는 / 선택지에 있는 값만 / 받는다');
select lives_ok($$ select public.submit_recruitment_application((select id from ids where k = 'r'),
  array[(select id from ids where k = '사무국'), (select id from ids where k = '재무국')],
  jsonb_build_object((select id from ids where k = 'q1')::text, ' 열심히 하겠습니다 ')) $$, '학생은 / 2지망까지 / 지원한다');
select is((select row(name, student_no, phone)::text from public.recruitment_applications),
  row('test.rc.s1', '2026000001', '010-0000-0001')::text, '지원서에 / 학번·전화번호가 / 함께 남는다');
insert into ids select 'a', id from public.recruitment_applications;

-- 열람 권한
set local request.jwt.claims = '{"sub":"d9900000-0000-0000-0000-000000000001","role":"authenticated"}';
select is((select count(*)::int from public.recruitment_answers where application_id = (select id from ids where k = 'a')), 3, '지망한 국의 국장은 / 지원서를 / 본다');
select lives_ok($$ select public.add_recruitment_review((select id from ids where k = 'a'), '가짜 메모') $$, '국장은 / 메모를 / 남긴다');
set local request.jwt.claims = '{"sub":"d9900000-0000-0000-0000-000000000002","role":"authenticated"}';
select is((select count(*)::int from public.recruitment_applications), 0, '지망하지 않은 국의 국장은 / 지원서를 / 못 본다');
set local request.jwt.claims = '{"sub":"c9900000-0000-0000-0000-000000000001","role":"authenticated"}';
select is((select count(*)::int from public.recruitment_applications), 0, '열람자가 아닌 국원은 / 지원서를 / 못 본다');
set local request.jwt.claims = '{"sub":"e9900000-0000-0000-0000-000000000001","role":"authenticated"}';
select lives_ok($$ select public.add_recruitment_viewer((select id from ids where k = 'r'), 'TEST.RC.V@hanyang.ac.kr') $$, '회장단은 / 열람자를 / 지정한다');
set local request.jwt.claims = '{"sub":"c9900000-0000-0000-0000-000000000001","role":"authenticated"}';
select is((select count(*)::int from public.recruitment_reviews), 1, '열람자는 / 지원서와 메모를 / 본다');

-- 결과: 지망 밖 국(홍보국)으로 합격. 공개 전에는 본인에게 안 보인다
set local request.jwt.claims = '{"sub":"e9900000-0000-0000-0000-000000000001","role":"authenticated"}';
select public.set_recruitment_result((select id from ids where k = 'a'), 'PASSED', (select id from ids where k = '홍보국'));
select throws_ok($$ select public.publish_recruitment_results((select id from ids where k = 'r')) $$,
  '55000', '마감한 공고만 결과를 공개할 수 있습니다.', '접수 중에는 / 결과를 / 공개할 수 없다');
set local request.jwt.claims = '{"sub":"b9900000-0000-0000-0000-000000000001","role":"authenticated"}';
select is((select count(*)::int from public.recruitment_results), 0, '공개 전 결과는 / 지원자에게 / 보이지 않는다');

set local request.jwt.claims = '{"sub":"e9900000-0000-0000-0000-000000000001","role":"authenticated"}';
select public.set_recruitment_status((select id from ids where k = 'r'), 'close');
-- 결과 미정인 지원자가 있으면 면접을 끝낼(결과를 공개할) 수 없다
reset role;
delete from public.recruitment_results where application_id = (select id from ids where k = 'a');
set local role authenticated;
select throws_ok($$ select public.publish_recruitment_results((select id from ids where k = 'r')) $$,
  '55000', null, '결과 미정인 지원자가 있으면 / 결과를 / 공개할 수 없다');
select public.set_recruitment_result((select id from ids where k = 'a'), 'PASSED', (select id from ids where k = '홍보국'));
select public.publish_recruitment_results((select id from ids where k = 'r'));
set local request.jwt.claims = '{"sub":"b9900000-0000-0000-0000-000000000001","role":"authenticated"}';
select is((select result::text from public.recruitment_results), 'PASSED', '공개 뒤에는 / 자기 결과를 / 본다');

-- 명단 등록: 대상 기수의 같은 이름 국(홍보국) 국원으로. 기수에 그 부서가 없으면 만든다. 두 번 하면 이미 있음으로 센다
reset role;
update public.departments set name = '홍보국(옛 이름)' where term_id = '00000000-0000-0000-0000-000000000001' and name = '홍보국';
set local role authenticated;
set local request.jwt.claims = '{"sub":"e9900000-0000-0000-0000-000000000001","role":"authenticated"}';
select is((select row(email, registered)::text from public.recruitment_passed_list((select id from ids where k = 'r'))),
  row('test.rc.s1@hanyang.ac.kr', false)::text, '합격자 목록에 / 이메일과 등록 여부가 / 나온다');
select is(public.register_recruitment_passed((select id from ids where k = 'r'), array[]::uuid[]),
  '{"registered": 0, "existing": 0, "no_department": 0}'::jsonb, '아무도 고르지 않으면 / 아무도 / 등록하지 않는다');
select is(public.register_recruitment_passed((select id from ids where k = 'r')),
  '{"registered": 1, "existing": 0, "no_department": 0}'::jsonb, '합격자를 / 가입 승인 명단에 / 넣는다');
select is((select d.name from public.approved_council_accounts a join public.departments d on d.id = a.department_id
  where a.term_id = '00000000-0000-0000-0000-000000000001' and a.student_no = '2026000001'),
  '홍보국', '기수에 같은 이름 부서가 없으면 / 등록할 때 / 만든다');
select ok((select registered from public.recruitment_passed_list((select id from ids where k = 'r'))),
  '등록한 합격자는 / 목록에 / 등록됨으로 나온다');
select is(public.register_recruitment_passed((select id from ids where k = 'r')),
  '{"registered": 0, "existing": 1, "no_department": 0}'::jsonb, '이미 명단에 있으면 / 건너뛴다');

select * from finish();
rollback;
