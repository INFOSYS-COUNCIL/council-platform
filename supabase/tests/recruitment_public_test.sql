-- 로그인 전(anon)에는 게시된 모집 공고만 읽고, 작성 중 공고·지원서·내부 열은 못 읽는다. 값은 가짜이며 rollback한다.
begin;
select plan(6);

insert into auth.users (id, aud, role, email, email_confirmed_at, raw_app_meta_data, raw_user_meta_data)
values ('e9940000-0000-0000-0000-000000000001', 'authenticated', 'authenticated', 'test.pub.e@hanyang.ac.kr', now(), '{"provider":"google"}', '{}');
insert into public.memberships (term_id, user_id, role)
values ('00000000-0000-0000-0000-000000000001', 'e9940000-0000-0000-0000-000000000001', 'EXECUTIVE');

create temp table ids (k text primary key, id uuid) on commit drop;
grant all on ids to authenticated, anon;
set local role authenticated;
set local request.jwt.claims = '{"sub":"e9940000-0000-0000-0000-000000000001","role":"authenticated"}';
insert into ids values ('pub', public.save_recruitment(null, '00000000-0000-0000-0000-000000000001',
  '가짜 공개 모집', '', now(), now() + interval '3 day'));
select public.save_recruitment_department((select id from ids where k = 'pub'), null, '사무국', '', 1);
select public.save_recruitment_question((select id from ids where k = 'pub'), null, '지원 동기', '', 'LONG', true, 100, null);
select public.set_recruitment_status((select id from ids where k = 'pub'), 'publish');
insert into ids values ('draft', public.save_recruitment(null, '00000000-0000-0000-0000-000000000001',
  '가짜 작성 중 모집', '', now(), now() + interval '3 day'));

reset role;
set local role anon;
set local request.jwt.claims = '{"role":"anon"}';
select is((select count(*)::int from public.recruitments where id = (select id from ids where k = 'pub')),
  1, '로그인 전에도 / 게시된 공고를 / 본다');
select is((select count(*)::int from public.recruitments where id = (select id from ids where k = 'draft')),
  0, '작성 중 공고는 / 로그인 전에 / 안 보인다');
select is((select count(*)::int from public.recruitment_departments where recruitment_id = (select id from ids where k = 'pub')),
  1, '게시된 공고의 / 모집 국을 / 본다');
select is((select count(*)::int from public.recruitment_questions where recruitment_id = (select id from ids where k = 'pub')),
  1, '게시된 공고의 / 질문을 / 본다');
select throws_ok($$ select created_by from public.recruitments $$, '42501', null, '작성자 같은 / 내부 열은 / 못 읽는다');
select throws_ok($$ select id from public.recruitment_applications $$, '42501', null, '지원서는 / 로그인 전에 / 못 읽는다');

select * from finish();
rollback;
