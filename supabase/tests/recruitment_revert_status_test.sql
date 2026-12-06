-- 모집 상태 한 단계씩 되돌리기. 모든 계정과 값은 가짜이며 rollback한다.
begin;
select plan(10);

insert into auth.users (id, aud, role, email, email_confirmed_at, raw_app_meta_data, raw_user_meta_data)
values
  ('e9940000-0000-0000-0000-000000000001', 'authenticated', 'authenticated', 'test.rv.e@hanyang.ac.kr', now(), '{"provider":"google"}', '{}'),
  ('b9940000-0000-0000-0000-000000000001', 'authenticated', 'authenticated', 'test.rv.s@hanyang.ac.kr', now(), '{"provider":"google"}', '{}');
insert into public.memberships (term_id, user_id, role, department_id)
values ('00000000-0000-0000-0000-000000000001', 'e9940000-0000-0000-0000-000000000001', 'EXECUTIVE', null);
insert into public.profile_private (user_id, student_no, phone, consent_version)
values ('b9940000-0000-0000-0000-000000000001', '2026000041', '010-0000-0041', 'test');

create temp table ids (k text primary key, id uuid) on commit drop;
grant all on ids to authenticated;

set local role authenticated;
set local request.jwt.claims = '{"sub":"e9940000-0000-0000-0000-000000000001","role":"authenticated"}';
insert into ids values ('r', public.save_recruitment(null, '00000000-0000-0000-0000-000000000001',
  '가짜 되돌리기 모집', '', now() - interval '1 day', now() + interval '1 day'));
insert into ids select 'd', public.save_recruitment_department((select id from ids where k = 'r'), null, '사무국', '', 1);
select public.set_recruitment_status((select id from ids where k = 'r'), 'publish');

-- 게시 → 작성 중: 지원서가 없을 때만
select lives_ok($$ select public.set_recruitment_status((select id from ids where k = 'r'), 'unpublish') $$,
  '지원서가 없으면 / 게시를 / 작성 중으로 되돌린다');
select is((select status::text from public.recruitments where id = (select id from ids where k = 'r')), 'DRAFT',
  '되돌린 공고는 / 작성 중 / 이다');
select public.set_recruitment_status((select id from ids where k = 'r'), 'publish');
set local request.jwt.claims = '{"sub":"b9940000-0000-0000-0000-000000000001","role":"authenticated"}';
select public.submit_recruitment_application((select id from ids where k = 'r'), array[(select id from ids where k = 'd')], '{}');
insert into ids select 'a', id from public.recruitment_applications;
set local request.jwt.claims = '{"sub":"e9940000-0000-0000-0000-000000000001","role":"authenticated"}';
select throws_ok($$ select public.set_recruitment_status((select id from ids where k = 'r'), 'unpublish') $$,
  '55000', '지원서가 있는 공고는 작성 중으로 되돌릴 수 없습니다.', '지원서가 있으면 / 작성 중으로 / 못 되돌린다');

-- 마감 → 접수 중: 새 마감 시각으로
select public.set_recruitment_status((select id from ids where k = 'r'), 'close');
select throws_ok($$ select public.reopen_recruitment((select id from ids where k = 'r'), now() - interval '1 hour') $$,
  '22023', null, '새 마감 시각이 / 지났으면 / 막는다');
select lives_ok($$ select public.reopen_recruitment((select id from ids where k = 'r'), now() + interval '2 day') $$,
  '마감한 공고를 / 새 마감 시각까지 / 다시 연다');
set local request.jwt.claims = '{"sub":"b9940000-0000-0000-0000-000000000001","role":"authenticated"}';
select throws_ok($$ select public.reopen_recruitment((select id from ids where k = 'r'), now() + interval '3 day') $$,
  '42501', null, '회장단이 아니면 / 접수를 / 다시 열 수 없다');

-- 결과 공개 → 면접 중: 결과를 다시 고칠 수 있다
set local request.jwt.claims = '{"sub":"e9940000-0000-0000-0000-000000000001","role":"authenticated"}';
select public.set_recruitment_status((select id from ids where k = 'r'), 'close');
select public.set_recruitment_result((select id from ids where k = 'a'), 'PASSED', (select id from ids where k = 'd'));
select public.publish_recruitment_results((select id from ids where k = 'r'));
select lives_ok($$ select public.set_recruitment_status((select id from ids where k = 'r'), 'unpublish_results') $$,
  '결과 공개를 / 면접 중으로 / 되돌린다');
select lives_ok($$ select public.set_recruitment_result((select id from ids where k = 'a'), 'FAILED', null) $$,
  '되돌리면 / 결과를 / 다시 고친다');
set local request.jwt.claims = '{"sub":"b9940000-0000-0000-0000-000000000001","role":"authenticated"}';
select is((select count(*)::int from public.recruitment_results), 0, '되돌리면 / 지원자에게서 결과가 / 다시 숨겨진다');
set local request.jwt.claims = '{"sub":"e9940000-0000-0000-0000-000000000001","role":"authenticated"}';
select throws_ok($$ select public.set_recruitment_status((select id from ids where k = 'r'), 'unpublish_results') $$,
  '55000', '결과를 공개하지 않은 공고입니다.', '공개하지 않았으면 / 되돌릴 / 결과가 없다');

select * from finish();
rollback;
