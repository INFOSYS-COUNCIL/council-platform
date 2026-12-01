begin;
select no_plan();
insert into auth.users (id,aud,role,email,email_confirmed_at,raw_app_meta_data,raw_user_meta_data) values
 ('eb870000-0000-0000-0000-000000000001','authenticated','authenticated','test.brand.exec@hanyang.ac.kr',now(),'{"provider":"google"}','{}'),
 ('db870000-0000-0000-0000-000000000001','authenticated','authenticated','test.brand.director@hanyang.ac.kr',now(),'{"provider":"google"}','{}'),
 ('ab870000-0000-0000-0000-000000000001','authenticated','authenticated','test.brand.member@hanyang.ac.kr',now(),'{"provider":"google"}','{}'),
 ('bb870000-0000-0000-0000-000000000001','authenticated','authenticated','test.brand.student@hanyang.ac.kr',now(),'{"provider":"google"}','{}');
insert into public.memberships(term_id,user_id,role,department_id)
select '00000000-0000-0000-0000-000000000001',u.id,u.role::public.member_role,d.id from (values
 ('eb870000-0000-0000-0000-000000000001'::uuid,'EXECUTIVE',null),
 ('db870000-0000-0000-0000-000000000001'::uuid,'DIRECTOR','재무국'),
 ('ab870000-0000-0000-0000-000000000001'::uuid,'MEMBER','재무국')
) u(id,role,dept) left join public.departments d on d.term_id='00000000-0000-0000-0000-000000000001' and d.name=u.dept;
select is((select file_size_limit from storage.buckets where id='council-branding'),2097152::bigint,'사진은 2MB 이하');
select is((select allowed_mime_types from storage.buckets where id='council-branding'),array['image/png','image/jpeg','image/webp'],'PNG JPG WebP만 허용');
set local role anon;
select throws_ok($$select public.set_site_logo('')$$,'42501',null,'비로그인은 사진을 바꾸지 못한다');
reset role;
set local role authenticated;
set local request.jwt.claims='{"sub":"db870000-0000-0000-0000-000000000001","role":"authenticated"}';
select throws_ok($$select public.set_site_logo('')$$,'42501',null,'국장은 사진을 바꾸지 못한다');
select throws_ok($$insert into storage.objects(bucket_id,name) values ('council-branding','db870000-0000-0000-0000-000000000001/00000000-0000-0000-0000-000000000001.png')$$,'42501',null,'국장은 업로드하지 못한다');
set local request.jwt.claims='{"sub":"bb870000-0000-0000-0000-000000000001","role":"authenticated"}';
select throws_ok($$select public.set_site_logo('')$$,'42501',null,'학생은 사진을 바꾸지 못한다');
set local request.jwt.claims='{"sub":"ab870000-0000-0000-0000-000000000001","role":"authenticated"}';
select throws_ok($$select public.set_site_logo('')$$,'42501',null,'국원은 사진을 바꾸지 못한다');
set local request.jwt.claims='{"sub":"eb870000-0000-0000-0000-000000000001","role":"authenticated"}';
select lives_ok($$insert into storage.objects(bucket_id,name,metadata) values ('council-branding','eb870000-0000-0000-0000-000000000001/00000000-0000-0000-0000-000000000001.png','{"mimetype":"image/png"}')$$,'회장단은 자신의 경로에 업로드한다');
select throws_ok($$insert into storage.objects(bucket_id,name) values ('council-branding','bb870000-0000-0000-0000-000000000001/00000000-0000-0000-0000-000000000001.png')$$,'42501',null,'타인 경로 업로드는 거부');
select is((public.set_site_logo('eb870000-0000-0000-0000-000000000001/00000000-0000-0000-0000-000000000001.png')).logo_path,'eb870000-0000-0000-0000-000000000001/00000000-0000-0000-0000-000000000001.png','회장단은 업로드 사진을 저장한다');
select throws_ok($$select public.set_site_logo('https://example.com/photo.png')$$,'22023',null,'외부 주소를 거부');
select throws_ok($$select public.set_site_logo('eb870000-0000-0000-0000-000000000001/00000000-0000-0000-0000-000000000002.png')$$,'22023',null,'존재하지 않는 업로드 거부');
select throws_ok($$select public.set_site_logo('eb870000-0000-0000-0000-000000000001/00000000-0000-0000-0000-000000000001.svg')$$,'22023',null,'SVG 거부');
select throws_ok($$update public.site_settings set logo_path=null$$,'42501',null,'테이블 직접 변경 거부');
reset role;
set local role anon;
select ok((select logo_path is not null from public.site_settings),'다른 사용자도 저장된 사진 설정을 읽는다');
select is((select count(*) from storage.objects where bucket_id='council-branding'),1::bigint,'공개 사진은 비로그인도 조회한다');
reset role;
set local role authenticated;
set local request.jwt.claims='{"sub":"eb870000-0000-0000-0000-000000000001","role":"authenticated"}';
select ok((public.set_site_logo('')).logo_path is null,'기본 사진으로 복원');
select * from finish();
rollback;
