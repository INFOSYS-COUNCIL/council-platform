-- 제목 없는 질문이 있으면 공고를 게시하지 못한다. 모든 계정과 값은 가짜이며 rollback한다.
begin;
select plan(2);

insert into auth.users (id, aud, role, email, email_confirmed_at, raw_app_meta_data, raw_user_meta_data)
values ('e9930000-0000-0000-0000-000000000001', 'authenticated', 'authenticated', 'test.rp.e@hanyang.ac.kr', now(), '{"provider":"google"}', '{}');
insert into public.memberships (term_id, user_id, role)
values ('00000000-0000-0000-0000-000000000001', 'e9930000-0000-0000-0000-000000000001', 'EXECUTIVE');

create temp table ids (k text primary key, id uuid) on commit drop;
grant all on ids to authenticated;
set local role authenticated;
set local request.jwt.claims = '{"sub":"e9930000-0000-0000-0000-000000000001","role":"authenticated"}';

insert into ids values ('r', public.save_recruitment(null, '00000000-0000-0000-0000-000000000001',
  '가짜 모집', '', now(), now() + interval '3 day'));
select public.save_recruitment_department((select id from ids where k = 'r'), null, '사무국', '', 1);
insert into ids select 'q', public.save_recruitment_question((select id from ids where k = 'r'), null, '제목 없는 질문', '', 'LONG', true, 100, null);

select throws_ok($$ select public.set_recruitment_status((select id from ids where k = 'r'), 'publish') $$,
  '55000', '제목 없는 질문이 있습니다. 질문 제목을 적은 뒤 게시해 주세요.', '제목 없는 질문이 있으면 / 게시할 수 / 없다');
select public.save_recruitment_question((select id from ids where k = 'r'), (select id from ids where k = 'q'), '지원 동기', '', 'LONG', true, 100, null);
select lives_ok($$ select public.set_recruitment_status((select id from ids where k = 'r'), 'publish') $$,
  '제목을 적으면 / 게시할 수 / 있다');

select * from finish();
rollback;
