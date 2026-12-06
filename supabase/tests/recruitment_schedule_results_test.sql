-- 결과 공개 시각 예약: 그 시각 전에는 지원자가 결과를 못 보고, 시각은 바꿀 수 있다. 모든 계정과 값은 가짜이며 rollback한다.
begin;
select plan(6);

insert into auth.users (id, aud, role, email, email_confirmed_at, raw_app_meta_data, raw_user_meta_data)
values
  ('e9930000-0000-0000-0000-000000000001', 'authenticated', 'authenticated', 'test.rs.e@hanyang.ac.kr', now(), '{"provider":"google"}', '{}'),
  ('b9930000-0000-0000-0000-000000000001', 'authenticated', 'authenticated', 'test.rs.s@hanyang.ac.kr', now(), '{"provider":"google"}', '{}');
insert into public.memberships (term_id, user_id, role, department_id)
values ('00000000-0000-0000-0000-000000000001', 'e9930000-0000-0000-0000-000000000001', 'EXECUTIVE', null);
insert into public.profile_private (user_id, student_no, phone, consent_version)
values ('b9930000-0000-0000-0000-000000000001', '2026000031', '010-0000-0031', 'test');

create temp table ids (k text primary key, id uuid) on commit drop;
grant all on ids to authenticated;

set local role authenticated;
set local request.jwt.claims = '{"sub":"e9930000-0000-0000-0000-000000000001","role":"authenticated"}';
insert into ids values ('r', public.save_recruitment(null, '00000000-0000-0000-0000-000000000001',
  '가짜 예약 모집', '', now() - interval '1 day', now() + interval '1 day'));
insert into ids select 'd', public.save_recruitment_department((select id from ids where k = 'r'), null, '사무국', '', 1);
select public.set_recruitment_status((select id from ids where k = 'r'), 'publish');
set local request.jwt.claims = '{"sub":"b9930000-0000-0000-0000-000000000001","role":"authenticated"}';
select public.submit_recruitment_application((select id from ids where k = 'r'), array[(select id from ids where k = 'd')], '{}');
insert into ids select 'a', id from public.recruitment_applications;
set local request.jwt.claims = '{"sub":"e9930000-0000-0000-0000-000000000001","role":"authenticated"}';
select public.set_recruitment_status((select id from ids where k = 'r'), 'close');
select public.set_recruitment_result((select id from ids where k = 'a'), 'PASSED', (select id from ids where k = 'd'));

select lives_ok($$ select public.publish_recruitment_results((select id from ids where k = 'r'), now() + interval '1 day') $$,
  '회장단은 / 결과 공개 시각을 / 정한다');
set local request.jwt.claims = '{"sub":"b9930000-0000-0000-0000-000000000001","role":"authenticated"}';
select is((select count(*)::int from public.recruitment_results), 0, '공개 시각 전에는 / 지원자가 결과를 / 못 본다');
set local request.jwt.claims = '{"sub":"e9930000-0000-0000-0000-000000000001","role":"authenticated"}';
select throws_ok($$ select public.set_recruitment_result((select id from ids where k = 'a'), 'FAILED', null) $$,
  '55000', null, '면접을 끝내면 / 공개 전에도 / 결과는 잠긴다');
-- 지난 시각을 넣으면 바로 공개한다
select public.publish_recruitment_results((select id from ids where k = 'r'), now() - interval '1 day');
select is((select results_published_at from public.recruitments where id = (select id from ids where k = 'r')),
  now(), '지난 시각이면 / 지금으로 / 공개한다');
set local request.jwt.claims = '{"sub":"b9930000-0000-0000-0000-000000000001","role":"authenticated"}';
select is((select result::text from public.recruitment_results), 'PASSED', '공개 시각이 되면 / 자기 결과를 / 본다');
set local request.jwt.claims = '{"sub":"e9930000-0000-0000-0000-000000000001","role":"authenticated"}';
select throws_ok($$ select public.publish_recruitment_results((select id from ids where k = 'r'), now() + interval '1 day') $$,
  '55000', '이미 결과를 공개했습니다.', '공개한 뒤에는 / 시각을 / 바꿀 수 없다');

select * from finish();
rollback;
