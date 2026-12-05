-- 합격자 학생회 등록(사용 피드백): 부서를 미리 만들지 않아도 된다.
--   모집 국 이름과 같은 기수 부서가 없으면 등록할 때 만든다(사용 중지된 같은 이름 부서는 다시 쓴다).
--   그래서 사이트 설정의 '부서 추가'는 없앴다. 이름 바꾸기·사용 중지·순서는 부서 화면에 남는다.
--   no_department는 이제 늘 0이지만 화면 호환을 위해 그대로 돌려준다.

create or replace function public.register_recruitment_passed(p_id uuid)
returns jsonb language plpgsql volatile security definer set search_path = '' as $$
declare
  v public.recruitments%rowtype := private.lock_open_recruitment(p_id);
  v_row record;
  v_dept uuid;
  v_registered integer := 0;
  v_existing integer := 0;
  v_no_department integer := 0;
begin
  if v.results_published_at is null then
    raise exception '결과를 공개한 뒤 등록할 수 있습니다.' using errcode = '55000';
  end if;
  if not exists (select 1 from public.terms where id = v.term_id and status in ('ACTIVE', 'DRAFT')) then
    raise exception '대상 기수가 이미 끝났습니다.' using errcode = '55000';
  end if;
  for v_row in
    select a.student_no, lower(p.email) as email, rd.name as department_name
    from public.recruitment_results r
    join public.recruitment_applications a on a.id = r.application_id
    join public.profiles p on p.id = a.user_id
    join public.recruitment_departments rd on rd.id = r.department_id
    where r.recruitment_id = p_id and r.result = 'PASSED' and a.status = 'SUBMITTED'
  loop
    -- 대상 기수에 같은 이름의 부서가 없으면 만들고(맨 뒤), 사용 중지된 부서면 다시 쓴다
    select id into v_dept from public.departments
    where term_id = v.term_id and name = v_row.department_name;
    if v_dept is null then
      insert into public.departments (term_id, name, sort_order)
      values (v.term_id, v_row.department_name,
        coalesce((select max(sort_order) from public.departments where term_id = v.term_id), 0) + 1)
      returning id into v_dept;
    else
      update public.departments set is_active = true where id = v_dept and not is_active;
    end if;
    if exists (
      select 1 from public.approved_council_accounts
      where term_id = v.term_id and (email = v_row.email or student_no = v_row.student_no)
    ) then
      v_existing := v_existing + 1;
    else
      insert into public.approved_council_accounts (term_id, email, student_no, role, department_id, registered_by)
      values (v.term_id, v_row.email, v_row.student_no, 'MEMBER', v_dept, (select auth.uid()));
      v_registered := v_registered + 1;
    end if;
  end loop;
  return jsonb_build_object('registered', v_registered, 'existing', v_existing, 'no_department', v_no_department);
end;
$$;
