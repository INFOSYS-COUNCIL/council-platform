-- 회장단이 지원서를 직접 추가한다(종이·구두로 지원했거나 접수 기간을 놓친 사람).
-- 합격 뒤 학생회 등록이 그 계정 이메일로 되므로, 사이트에 한 번 로그인한 학교 계정만 받는다.
-- 접수 기간·필수 답은 보지 않는다(답은 빈칸으로 남고 면접에서 채운다). 결과 발표 뒤에는 막는다.
create function public.add_recruitment_application(
  p_recruitment_id uuid,
  p_email text,
  p_name text,
  p_student_no text,
  p_phone text,
  p_choices uuid[]
)
returns uuid
language plpgsql
volatile
security definer
set search_path = ''
as $$
declare
  v public.recruitments%rowtype := private.lock_open_recruitment(p_recruitment_id);
  v_user uuid;
  v_app uuid;
begin
  if v.results_published_at is not null then
    raise exception '결과를 발표한 뒤에는 지원서를 추가할 수 없습니다.' using errcode = '55000';
  end if;
  select p.id into v_user from public.profiles p where lower(p.email) = lower(trim(p_email));
  if v_user is null then
    raise exception '이 학교 이메일로 로그인한 계정이 없습니다. 지원자가 사이트에 한 번 로그인한 뒤 추가해 주세요.' using errcode = '22023';
  end if;
  if trim(coalesce(p_name, '')) = '' or coalesce(p_student_no, '') !~ '^[0-9]{6,12}$'
    or coalesce(p_phone, '') !~ '^010-[0-9]{4}-[0-9]{4}$' then
    raise exception '이름, 학번(숫자), 전화번호(010-0000-0000)를 확인해 주세요.' using errcode = '22023';
  end if;
  if coalesce(cardinality(p_choices), 0) not between 1 and 2
    or (cardinality(p_choices) = 2 and p_choices[1] = p_choices[2])
    or exists (
      select 1 from unnest(p_choices) c(id)
      where not exists (select 1 from public.recruitment_departments d where d.id = c.id and d.recruitment_id = p_recruitment_id)
    ) then
    raise exception '1지망을 고르고, 2지망은 1지망과 다른 국으로 골라 주세요.' using errcode = '22023';
  end if;

  insert into public.recruitment_applications (recruitment_id, user_id, name, student_no, phone)
  values (p_recruitment_id, v_user, trim(p_name), p_student_no, p_phone)
  on conflict (recruitment_id, user_id) do nothing
  returning id into v_app;
  if v_app is null then
    raise exception '이 계정의 지원서가 이미 있습니다.' using errcode = '23505';
  end if;

  insert into public.recruitment_choices (application_id, recruitment_id, priority, department_id)
  select v_app, p_recruitment_id, o.n, o.id from unnest(p_choices) with ordinality o(id, n);
  insert into public.recruitment_answers (application_id, recruitment_id, question_id, question_label, answer)
  select v_app, p_recruitment_id, q.id, q.label, ''
  from public.recruitment_questions q where q.recruitment_id = p_recruitment_id;
  return v_app;
end;
$$;

revoke all on function public.add_recruitment_application(uuid, text, text, text, text, uuid[]) from public, anon;
grant execute on function public.add_recruitment_application(uuid, text, text, text, text, uuid[]) to authenticated;
