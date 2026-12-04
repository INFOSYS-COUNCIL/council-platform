-- 합격자 등록을 화면에서 골라서 한다: 국별 합격자 목록(이메일·이미 등록 여부)을 보여 주고, 체크한 사람만 등록한다.
-- 이메일은 프로필 RLS 밖이라 모집 관리자만 부르는 함수로 읽는다.
create function public.recruitment_passed_list(p_id uuid)
returns table (application_id uuid, name text, student_no text, email text, department_id uuid, registered boolean)
language plpgsql stable security definer set search_path = '' as $$
declare
  v_term uuid;
begin
  perform private.require_recruitment_manager();
  select term_id into v_term from public.recruitments where id = p_id;
  return query
  select a.id, a.name, a.student_no, lower(p.email), r.department_id,
    exists (
      select 1 from public.approved_council_accounts c
      where c.term_id = v_term and (c.email = lower(p.email) or c.student_no = a.student_no)
    )
  from public.recruitment_results r
  join public.recruitment_applications a on a.id = r.application_id
  join public.profiles p on p.id = a.user_id
  where r.recruitment_id = p_id and r.result = 'PASSED' and a.status = 'SUBMITTED'
  order by a.name;
end;
$$;

drop function public.register_recruitment_passed(uuid);
create function public.register_recruitment_passed(p_id uuid, p_application_ids uuid[] default null)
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
    select a.student_no, lower(p.email) as email, rd.name as department_name, rd.department_lineage_id
    from public.recruitment_results r
    join public.recruitment_applications a on a.id = r.application_id
    join public.profiles p on p.id = a.user_id
    join public.recruitment_departments rd on rd.id = r.department_id
    where r.recruitment_id = p_id and r.result = 'PASSED' and a.status = 'SUBMITTED'
      and (p_application_ids is null or a.id = any (p_application_ids))
  loop
    -- 대상 기수에 같은 이름의 부서가 없으면 만들고(맨 뒤), 사용 중지된 부서면 다시 쓴다
    -- 같은 계보(이름을 바꿨어도 같은 국)를 먼저, 없으면 같은 이름 부서
    select id into v_dept from public.departments
    where term_id = v.term_id
      and (lineage_id = v_row.department_lineage_id or name = v_row.department_name)
    order by (lineage_id = v_row.department_lineage_id) desc nulls last
    limit 1;
    if v_dept is null then
      insert into public.departments (term_id, name, sort_order, lineage_id)
      values (v.term_id, v_row.department_name,
        coalesce((select max(sort_order) from public.departments where term_id = v.term_id), 0) + 1,
        coalesce(v_row.department_lineage_id, gen_random_uuid()))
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

revoke all on function public.recruitment_passed_list(uuid), public.register_recruitment_passed(uuid, uuid[]) from public, anon;
grant execute on function public.recruitment_passed_list(uuid), public.register_recruitment_passed(uuid, uuid[]) to authenticated;
