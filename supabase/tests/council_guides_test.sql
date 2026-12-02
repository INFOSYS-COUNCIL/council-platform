-- 학생회 전체 가이드라인
-- 모든 계정은 가짜다. 트랜잭션 끝에 rollback되어 DB에 남지 않는다.
begin;
select plan(6);

insert into public.departments (term_id, name) values ('00000000-0000-0000-0000-000000000001', '전체가이드시험국');

insert into auth.users (id, aud, role, email, email_confirmed_at, raw_app_meta_data, raw_user_meta_data)
values
  ('e4200000-0000-0000-0000-000000000001', 'authenticated', 'authenticated', 'test.cg.e@hanyang.ac.kr', now(), '{"provider":"google"}', '{}'),
  ('d4200000-0000-0000-0000-000000000001', 'authenticated', 'authenticated', 'test.cg.d@hanyang.ac.kr', now(), '{"provider":"google"}', '{}'),
  ('a4200000-0000-0000-0000-000000000001', 'authenticated', 'authenticated', 'test.cg.m@hanyang.ac.kr', now(), '{"provider":"google"}', '{}');

insert into public.memberships (term_id, user_id, role, department_id)
values
  ('00000000-0000-0000-0000-000000000001', 'e4200000-0000-0000-0000-000000000001', 'EXECUTIVE', null),
  ('00000000-0000-0000-0000-000000000001', 'd4200000-0000-0000-0000-000000000001', 'DIRECTOR',
    (select id from public.departments where term_id = '00000000-0000-0000-0000-000000000001' and name = '전체가이드시험국')),
  ('00000000-0000-0000-0000-000000000001', 'a4200000-0000-0000-0000-000000000001', 'MEMBER',
    (select id from public.departments where term_id = '00000000-0000-0000-0000-000000000001' and name = '전체가이드시험국'));

create temp table ids (name text primary key, id uuid not null);
grant select, insert on ids to authenticated;
set local role authenticated;

set local request.jwt.claims = '{"sub":"d4200000-0000-0000-0000-000000000001","role":"authenticated"}';
select throws_ok(
  $$ select public.create_council_guide('00000000-0000-0000-0000-000000000001', '국장이 쓴 전체 가이드', '{}', '\x00'::bytea, '\x00'::bytea) $$,
  '42501', null, '국장은 / 학생회 전체 가이드를 / 만들 수 없다');

set local request.jwt.claims = '{"sub":"e4200000-0000-0000-0000-000000000001","role":"authenticated"}';
insert into ids select 'g', public.create_council_guide('00000000-0000-0000-0000-000000000001', '회의 진행 규칙', array['회의'], '\x00'::bytea, '\x00'::bytea);
select ok((select is_council_guide and guide_department_id is null from public.meeting_minutes where id = (select id from ids where name = 'g')),
  '회장단은 / 학생회 전체 가이드를 / 만들 수 있다');
select ok(private.can_edit_meeting((select id from ids where name = 'g')), '회장단은 / 전체 가이드 본문을 / 고칠 수 있다');

set local request.jwt.claims = '{"sub":"a4200000-0000-0000-0000-000000000001","role":"authenticated"}';
select is((select count(*)::int from public.meeting_minutes where id = (select id from ids where name = 'g')), 1,
  '국원도 / 전체 가이드를 / 읽을 수 있다');
select ok(not private.can_edit_meeting((select id from ids where name = 'g')), '국원은 / 전체 가이드 본문을 / 고칠 수 없다');

set local request.jwt.claims = '{"sub":"d4200000-0000-0000-0000-000000000001","role":"authenticated"}';
select ok(not private.can_edit_meeting((select id from ids where name = 'g')), '국장도 / 전체 가이드 본문은 / 고칠 수 없다');

select * from finish();
rollback;
