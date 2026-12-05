-- 로그인 전에도 게시된 모집 공고(제목·소개·기간·모집 국·질문)를 볼 수 있게 한다.
-- 작성 중·취소된 공고, 지원서, 작성자·기수 같은 내부 열은 그대로 막는다(열 단위로만 연다).
grant select (id, title, description, starts_at, ends_at, status, results_published_at)
  on public.recruitments to anon;
grant select (id, recruitment_id, name, description, sort_order)
  on public.recruitment_departments to anon;
grant select (id, recruitment_id, label, description, kind, required, max_length, options, sort_order)
  on public.recruitment_questions to anon;

create policy "recruitments: published to anon" on public.recruitments
  for select to anon using (status = 'PUBLISHED');
create policy "recruitment departments: published to anon" on public.recruitment_departments
  for select to anon using (exists (
    select 1 from public.recruitments r where r.id = recruitment_id and r.status = 'PUBLISHED'));
create policy "recruitment questions: published to anon" on public.recruitment_questions
  for select to anon using (exists (
    select 1 from public.recruitments r where r.id = recruitment_id and r.status = 'PUBLISHED'));
