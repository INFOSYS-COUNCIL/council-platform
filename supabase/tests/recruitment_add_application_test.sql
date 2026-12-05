-- 회장단이 지원서를 직접 추가하고, 구성원이 아닌 사람도 열람자로 지정한다. 모든 계정과 값은 가짜이며 rollback한다.
begin;
select plan(23);

insert into auth.users (id, aud, role, email, email_confirmed_at, raw_app_meta_data, raw_user_meta_data)
values
  ('e9920000-0000-0000-0000-000000000001', 'authenticated', 'authenticated', 'test.ra.e@hanyang.ac.kr', now(), '{"provider":"google"}', '{}'),
  ('c9920000-0000-0000-0000-000000000001', 'authenticated', 'authenticated', 'test.ra.m@hanyang.ac.kr', now(), '{"provider":"google"}', '{}'),
  ('b9920000-0000-0000-0000-000000000001', 'authenticated', 'authenticated', 'test.ra.s@hanyang.ac.kr', now(), '{"provider":"google"}', '{}'),
  ('a9920000-0000-0000-0000-000000000001', 'authenticated', 'authenticated', 'test.ra.out@hanyang.ac.kr', now(), '{"provider":"google"}', '{}');
insert into public.memberships (term_id, user_id, role, department_id)
values
  ('00000000-0000-0000-0000-000000000001', 'e9920000-0000-0000-0000-000000000001', 'EXECUTIVE', null),
  ('00000000-0000-0000-0000-000000000001', 'c9920000-0000-0000-0000-000000000001', 'MEMBER',
    (select id from public.departments where term_id = '00000000-0000-0000-0000-000000000001' and name = '재무국'));

create temp table ids (k text primary key, id uuid) on commit drop;
grant all on ids to authenticated;

set local role authenticated;
set local request.jwt.claims = '{"sub":"e9920000-0000-0000-0000-000000000001","role":"authenticated"}';
-- 접수 기간이 이미 지난 공고에 필수 질문 하나
insert into ids values ('r', public.save_recruitment(null, '00000000-0000-0000-0000-000000000001',
  '가짜 지난 모집', '', now() - interval '3 day', now() - interval '1 day'));
insert into ids select 'd', public.save_recruitment_department((select id from ids where k = 'r'), null, '사무국', '', 1);
select public.save_recruitment_question((select id from ids where k = 'r'), null, '지원 동기', '', 'LONG', true, 100, null);
insert into ids values ('r2', public.save_recruitment(null, '00000000-0000-0000-0000-000000000001',
  '가짜 다른 모집', '', now() - interval '3 day', now() - interval '1 day'));
insert into ids select 'd2', public.save_recruitment_department((select id from ids where k = 'r2'), null, '사무국', '', 1);

select lives_ok($$ insert into ids select 'a', public.add_recruitment_application((select id from ids where k = 'r'),
  'TEST.RA.S@hanyang.ac.kr', '가짜 지원자', '2026000009', '010-0000-0009', array[(select id from ids where k = 'd')]) $$,
  '회장단은 / 기간이 지나도·필수 답 없이 / 지원서를 추가한다');
select is((select user_id from public.recruitment_applications where id = (select id from ids where k = 'a')),
  'b9920000-0000-0000-0000-000000000001'::uuid, '지원서는 / 그 이메일 계정에 / 붙는다');
select is((select answer from public.recruitment_answers where application_id = (select id from ids where k = 'a')),
  '', '답을 안 적으면 / 빈칸으로 / 남는다');
select lives_ok($$ insert into ids select 'a2', public.add_recruitment_application((select id from ids where k = 'r'),
  'test.ra.e@hanyang.ac.kr', '가짜 지원자2', '2026000012', '010-0000-0012', array[(select id from ids where k = 'd')],
  jsonb_build_object((select id from public.recruitment_questions where recruitment_id = (select id from ids where k = 'r'))::text, '종이로 받은 답')) $$,
  '회장단은 / 지원서 답도 / 함께 넣는다');
select is((select answer from public.recruitment_answers where application_id = (select id from ids where k = 'a2')),
  '종이로 받은 답', '넣은 답이 / 그대로 / 남는다');
select throws_ok($$ select public.add_recruitment_application((select id from ids where k = 'r'),
  'test.ra.s@hanyang.ac.kr', '가짜 지원자', '2026000009', '010-0000-0009', array[(select id from ids where k = 'd')]) $$,
  '23505', '이 이메일의 지원서가 이미 있습니다.', '같은 이메일은 / 두 번 / 추가하지 않는다');
select throws_ok($$ select public.add_recruitment_application((select id from ids where k = 'r'),
  'test.ra.none@example.com', '가짜', '2026000010', '010-0000-0010', array[(select id from ids where k = 'd')]) $$,
  '22023', '학교 이메일(@hanyang.ac.kr)을 입력해 주세요.', '학교 이메일이 아니면 / 받지 / 않는다');
select throws_ok($$ select public.add_recruitment_application((select id from ids where k = 'r'),
  'test.ra.e@hanyang.ac.kr', '가짜', '20a', '010-0000-0010', array[(select id from ids where k = 'd')]) $$,
  '22023', null, '학번은 / 숫자만 / 받는다');

-- 구성원이 아닌 계정도 열람자가 되어 그 공고 지원서를 본다
select lives_ok($$ select public.add_recruitment_viewer((select id from ids where k = 'r'), 'test.ra.out@hanyang.ac.kr') $$,
  '학생회가 아닌 계정도 / 열람자로 / 지정한다');
select throws_ok($$ select public.add_recruitment_viewer((select id from ids where k = 'r'), 'test.ra.nobody@hanyang.ac.kr') $$,
  '22023', null, '로그인한 적 없는 이메일은 / 열람자로 / 못 넣는다');
set local request.jwt.claims = '{"sub":"a9920000-0000-0000-0000-000000000001","role":"authenticated"}';
select is((select count(*)::int from public.recruitment_applications where recruitment_id = (select id from ids where k = 'r')),
  2, '외부 열람자는 / 그 공고 지원서를 / 본다');

set local request.jwt.claims = '{"sub":"c9920000-0000-0000-0000-000000000001","role":"authenticated"}';
select throws_ok($$ select public.add_recruitment_application((select id from ids where k = 'r'),
  'test.ra.m@hanyang.ac.kr', '가짜', '2026000011', '010-0000-0011', array[(select id from ids where k = 'd')]) $$,
  '42501', null, '국원은 / 지원서를 / 추가할 수 없다');

-- 아직 로그인한 적 없는 지원자: 이메일로 넣어 두고, 처음 로그인하면 그 계정에 이어진다
set local request.jwt.claims = '{"sub":"e9920000-0000-0000-0000-000000000001","role":"authenticated"}';
select lives_ok($$ insert into ids select 'p', public.add_recruitment_application((select id from ids where k = 'r'),
  'Test.RA.New@hanyang.ac.kr', '가짜 미가입', '2026000013', '010-0000-0013', array[(select id from ids where k = 'd')]) $$,
  '로그인한 적 없는 학교 이메일도 / 지원서를 / 추가한다');
select is((select user_id from public.recruitment_applications where id = (select id from ids where k = 'p')),
  null, '로그인 전에는 / 계정 없이 / 이메일로만 둔다');
select is((select email from public.recruitment_applications where id = (select id from ids where k = 'p')),
  'test.ra.new@hanyang.ac.kr', '이메일은 / 소문자로 / 남는다');
reset role;
insert into auth.users (id, aud, role, email, email_confirmed_at, raw_app_meta_data, raw_user_meta_data)
values ('b9920000-0000-0000-0000-000000000002', 'authenticated', 'authenticated', 'test.ra.new@hanyang.ac.kr', now(), '{"provider":"google"}', '{}');
set local role authenticated;
select is((select user_id from public.recruitment_applications where id = (select id from ids where k = 'p')),
  'b9920000-0000-0000-0000-000000000002'::uuid, '처음 로그인하면 / 미리 넣은 지원서가 / 그 계정에 이어진다');
-- 본인이 로그인해 입력한 내 정보가 회장단이 적은 정보보다 우선이다
set local request.jwt.claims = '{"sub":"b9920000-0000-0000-0000-000000000002","role":"authenticated"}';
select public.save_my_private_info('가짜 본인이름', '2026009999', '010-9999-0000', 'test');
set local request.jwt.claims = '{"sub":"e9920000-0000-0000-0000-000000000001","role":"authenticated"}';
select is(
  (select name || '/' || student_no || '/' || phone from public.recruitment_applications where id = (select id from ids where k = 'p')),
  '가짜 본인이름/2026009999/010-9999-0000', '본인이 입력한 이름·학번·전화번호로 / 회장단이 넣은 지원서가 / 바뀐다');
-- 이미 내 정보를 입력한 사람이면 추가할 때부터 그 정보로 들어간다
insert into ids select 'p2', public.add_recruitment_application((select id from ids where k = 'r2'),
  'test.ra.new@hanyang.ac.kr', '회장단이 적은 이름', '2026000014', '010-0000-0014', array[(select id from ids where k = 'd2')]);
select is(
  (select name || '/' || student_no from public.recruitment_applications where id = (select id from ids where k = 'p2')),
  '가짜 본인이름/2026009999', '내 정보를 이미 입력한 사람은 / 추가할 때부터 / 그 정보로 들어간다');

-- 결과를 발표하면 면접은 읽기만 한다
insert into ids select 'iq', public.save_recruitment_interview_question((select id from ids where k = 'r'), null, null, null, '가짜 면접 질문');
select lives_ok($$ select public.save_recruitment_interview_note((select id from ids where k = 'a'), (select id from ids where k = 'iq'), '가짜 기록') $$,
  '발표 전에는 / 면접 기록을 / 남긴다');
reset role;
update public.recruitments set results_published_at = now() where id = (select id from ids where k = 'r');
set local role authenticated;
select throws_ok($$ select public.save_recruitment_interview_note((select id from ids where k = 'a'), (select id from ids where k = 'iq'), '고친 기록') $$,
  '55000', '결과를 발표한 공고의 면접 기록은 읽기만 할 수 있습니다.', '발표 뒤에는 / 면접 기록을 / 고칠 수 없다');
select throws_ok($$ select public.set_recruitment_result((select id from ids where k = 'a'), 'FAILED', null) $$,
  '55000', null, '발표 뒤에는 / 결과를 / 바꿀 수 없다');
select throws_ok($$ select public.save_recruitment_interview_question((select id from ids where k = 'r'), null, null, null, '늦은 질문') $$,
  '55000', null, '발표 뒤에는 / 면접 질문을 / 더할 수 없다');

select hasnt_function('public', 'withdraw_recruitment_application', array['uuid'], '지원 취소 함수는 / 없다(수정만 한다)');
select * from finish();
rollback;
