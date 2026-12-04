-- 부서 계보: 기수가 바뀌어도 "같은 국"임을 이름이 아니라 lineage_id로 잇는다(이름을 바꿔도 이어진다).
-- 지난 기수 조직 불러오기는 계보를 물려받고, 기수 넘기기·건의 담당 국·모집 국(국장 열람·면접관·합격자 등록)은
-- 계보가 같으면 먼저 잇고, 계보가 없거나 다르면 예전처럼 같은 이름으로 잇는다.
alter table public.departments add column lineage_id uuid not null default gen_random_uuid();
alter table public.departments add constraint departments_term_lineage_key unique (term_id, lineage_id);

-- 이미 있는 부서: 이름이 같은 부서끼리 한 계보로 묶는다(가장 먼저 만든 기수의 것)
update public.departments d set lineage_id = f.lineage_id
from (
  select distinct on (d2.name) d2.name, d2.lineage_id
  from public.departments d2 join public.terms t on t.id = d2.term_id
  order by d2.name, t.generation nulls last, t.created_at
) f
where d.name = f.name and d.lineage_id <> f.lineage_id;

-- 모집 국이 어느 부서 계보에서 왔는지(불러오기로 만든 모집 국만). 직접 만든 모집 국은 이름으로 잇는다
alter table public.recruitment_departments add column department_lineage_id uuid;
update public.recruitment_departments rd set department_lineage_id = d.lineage_id
from public.recruitments r, public.departments d
where r.id = rd.recruitment_id and d.term_id = r.term_id and d.name = rd.name;

create or replace function public.transition_term(p_confirm_name text)
returns uuid
language plpgsql
volatile
security definer
set search_path = ''
as $$
declare
  v_from public.terms%rowtype;
  v_to public.terms%rowtype;
  v_today date := (now() at time zone 'Asia/Seoul')::date;
  v_moved integer;
begin
  perform private.require_current_executive();
  -- 동시에 두 번 누르는 것을 막는다
  select * into v_from from public.terms where id = private.active_term_id() for update;
  select * into v_to from public.terms where id = private.next_term_id() for update;
  if v_to.id is null then
    raise exception '준비 중인 다음 기수가 없습니다.' using errcode = '55000';
  end if;
  if trim(coalesce(p_confirm_name, '')) <> v_to.name then
    raise exception '확인을 위해 다음 기수 이름을 정확히 입력해 주세요.' using errcode = '22023';
  end if;
  if not exists (select 1 from public.approved_council_accounts where term_id = v_to.id and role = 'EXECUTIVE' and is_active) then
    raise exception '차기 회장단을 한 명 이상 등록해야 넘길 수 있습니다.' using errcode = '55000';
  end if;
  if exists (
    select 1 from public.memberships m
    where m.term_id = v_from.id and m.role = 'EXECUTIVE' and m.is_active
      and not exists (select 1 from public.term_transition_approvals ap where ap.term_id = v_to.id and ap.user_id = m.user_id)
  ) then
    raise exception '현재 회장단 전원이 동의해야 넘길 수 있습니다.' using errcode = '55000';
  end if;

  -- 처리 안 된 건의를 새 기수로. 담당 국은 같은 이름의 국으로 다시 잇고(없으면 비움), 담당자는 비운다
  update public.suggestions s
    set term_id = v_to.id,
        assigned_department_id = (
          select nd.id from public.departments od
          join public.departments nd on nd.term_id = v_to.id and (nd.lineage_id = od.lineage_id or nd.name = od.name)
          where od.id = s.assigned_department_id
          order by (nd.lineage_id = od.lineage_id) desc limit 1),
        assigned_user_id = null,
        previous_department_name = (select od.name from public.departments od where od.id = s.assigned_department_id)
  where s.term_id = v_from.id and s.status in ('RECEIVED', 'IN_REVIEW');
  get diagnostics v_moved = row_count;

  update public.terms set status = 'CLOSED', ends_on = greatest(v_today, coalesce(starts_on, v_today)) where id = v_from.id;
  update public.terms set status = 'ACTIVE', starts_on = v_today where id = v_to.id;

  -- 이미 가입한 사람의 차기 승인은 바로 소속으로 만든다(아직 가입 전이면 처음 로그인할 때 만들어진다)
  with activated as (
    update public.approved_council_accounts a
      set activated_user_id = p.id, activated_at = now()
    from public.profiles p
    where a.term_id = v_to.id and a.is_active and a.activated_user_id is null and p.email = a.email
    returning a.*
  )
  insert into public.memberships (term_id, user_id, role, department_id, position_id, approved_account_id)
  select term_id, activated_user_id, role, department_id, position_id, id from activated
  on conflict do nothing;

  update public.site_settings set council_generation = v_to.generation where id and v_to.generation is not null;
  insert into public.term_transitions (from_term_id, to_term_id, from_generation, to_generation, moved_suggestions, transitioned_by)
  values (v_from.id, v_to.id, v_from.generation, v_to.generation, v_moved, (select auth.uid()));
  delete from public.term_transition_approvals where term_id = v_to.id;
  return v_to.id;
end;
$$;

create or replace function public.import_previous_term(p_parts text[])
returns jsonb
language plpgsql
volatile
security definer
set search_path = ''
as $$
declare
  v_from uuid := private.require_import_source();
  v_to uuid := private.active_term_id();
  v_user uuid := (select auth.uid());
  v_old_prefix text;
  v_new_prefix text;
  v_counts jsonb := '{}';
  v_files jsonb := '[]';
  v_n integer;
  v_form record;
  v_new_form uuid;
begin
  v_old_prefix := v_from::text || '/';
  v_new_prefix := v_to::text || '/';

  if 'org' = any (p_parts) then
    insert into public.departments (term_id, name, sort_order, is_active, lineage_id)
    select v_to, d.name, d.sort_order, d.is_active, d.lineage_id
    from public.departments d
    where d.term_id = v_from
      and not exists (select 1 from public.departments n where n.term_id = v_to and (n.name = d.name or n.lineage_id = d.lineage_id));
    get diagnostics v_n = row_count;
    v_counts := v_counts || jsonb_build_object('departments', v_n);
    -- 재무 담당 표시: 지금 기수에 아직 없을 때만 같은 이름 부서에 옮긴다
    if not exists (select 1 from public.departments where term_id = v_to and is_finance) then
      update public.departments n set is_finance = true
      from public.departments d
      where d.term_id = v_from and d.is_finance and n.term_id = v_to and n.lineage_id = d.lineage_id;
    end if;
    -- 넘기면서 담당 국이 비워진 건의는 이제 생긴 같은 이름 국으로 다시 잇는다
    update public.suggestions s
      set assigned_department_id = n.id, previous_department_name = null
    from public.departments n
    where s.term_id = v_to and s.assigned_department_id is null
      and n.term_id = v_to
      and (n.name = s.previous_department_name or n.lineage_id in (
        select od.lineage_id from public.departments od where od.term_id = v_from and od.name = s.previous_department_name));

    insert into public.positions (term_id, name, sort_order, is_active)
    select v_to, p.name, p.sort_order, p.is_active
    from public.positions p
    where p.term_id = v_from
      and not exists (select 1 from public.positions n where n.term_id = v_to and n.name = p.name);
    get diagnostics v_n = row_count;
    v_counts := v_counts || jsonb_build_object('positions', v_n);
  end if;

  if 'meeting_templates' = any (p_parts) then
    insert into public.meeting_templates (term_id, name, blocks, is_active, created_by)
    select v_to, t.name, t.blocks, t.is_active, v_user
    from public.meeting_templates t
    where t.term_id = v_from
      and not exists (select 1 from public.meeting_templates n where n.term_id = v_to and n.name = t.name);
    get diagnostics v_n = row_count;
    v_counts := v_counts || jsonb_build_object('meeting_templates', v_n);
  end if;

  if 'card_templates' = any (p_parts) then
    -- 파일 경로는 "<기수>/<uuid>.<확장자>"라 기수 폴더만 바꾸면 겹치지 않는 새 경로가 된다
    with copied as (
      insert into public.card_templates (term_id, name, width, height, background_color, background_path, font_path, layouts, created_by)
      select v_to, t.name, t.width, t.height, t.background_color,
        replace(t.background_path, v_old_prefix, v_new_prefix),
        replace(t.font_path, v_old_prefix, v_new_prefix),
        replace(t.layouts::text, v_old_prefix, v_new_prefix)::jsonb,
        v_user
      from public.card_templates t
      where t.term_id = v_from
        and not exists (select 1 from public.card_templates n where n.term_id = v_to and n.name = t.name)
      returning background_path, font_path, layouts
    ), paths as (
      select background_path as path from copied
      union select font_path from copied
      union select l ->> 'backgroundPath' from copied, jsonb_array_elements(copied.layouts) l
    )
    select coalesce(jsonb_agg(jsonb_build_object(
        'bucket', 'card-assets', 'from', replace(path, v_new_prefix, v_old_prefix), 'to', path)), '[]'),
      (select count(*) from copied)
    into v_files, v_n
    from paths
    where path like v_new_prefix || '%';
    v_counts := v_counts || jsonb_build_object('card_templates', v_n);
  end if;

  if 'finance_forms' = any (p_parts) then
    v_n := 0;
    for v_form in
      select f.name, f.sensitive, v.file_path, v.file_name
      from public.finance_forms f
      join lateral (
        select file_path, file_name from public.finance_form_versions
        where form_id = f.id order by version desc limit 1
      ) v on true
      where f.term_id = v_from
        and not exists (select 1 from public.finance_forms n where n.term_id = v_to and n.name = f.name)
    loop
      insert into public.finance_forms (term_id, name, sensitive, created_by)
      values (v_to, v_form.name, v_form.sensitive, v_user)
      returning id into v_new_form;
      insert into public.finance_form_versions (form_id, version, file_path, file_name, uploaded_by)
      values (v_new_form, 1, replace(v_form.file_path, v_old_prefix, v_new_prefix), v_form.file_name, v_user);
      v_files := v_files || jsonb_build_object(
        'bucket', 'finance-files', 'from', v_form.file_path, 'to', replace(v_form.file_path, v_old_prefix, v_new_prefix));
      v_n := v_n + 1;
    end loop;
    v_counts := v_counts || jsonb_build_object('finance_forms', v_n);
  end if;

  return jsonb_build_object('counts', v_counts, 'files', v_files);
end;
$$;

create or replace function private.can_view_application(p_application_id uuid)
returns boolean language sql stable security definer set search_path = '' as $$
  select exists (
    select 1 from public.recruitment_applications a
    where a.id = p_application_id
      and (
        private.can_review_recruitment(a.recruitment_id)
        or exists (
          select 1
          from public.recruitment_choices c
          join public.recruitment_departments rd on rd.id = c.department_id
          join private.current_membership(private.active_term_id()) cm on cm.role = 'DIRECTOR'
          join public.departments d on d.id = cm.department_id
          where c.application_id = a.id and (rd.department_lineage_id = d.lineage_id or rd.name = d.name)
        )
      )
  )
$$;

create or replace function private.can_interview(p_recruitment_id uuid)
returns boolean language sql stable security definer set search_path = '' as $$
  select private.can_review_recruitment(p_recruitment_id) or exists (
    select 1
    from public.recruitment_departments rd
    join private.current_membership(private.active_term_id()) cm on cm.role = 'DIRECTOR'
    join public.departments d on d.id = cm.department_id
    where rd.recruitment_id = p_recruitment_id and (rd.department_lineage_id = d.lineage_id or rd.name = d.name)
  )
$$;

create or replace function public.import_recruitment_departments(p_recruitment_id uuid, p_term_id uuid)
returns integer language plpgsql volatile security definer set search_path = '' as $$
declare
  v_count integer;
begin
  perform private.lock_open_recruitment(p_recruitment_id);
  insert into public.recruitment_departments (recruitment_id, name, sort_order, department_lineage_id)
  select p_recruitment_id, left(d.name, 30), d.sort_order, d.lineage_id
  from public.departments d
  where d.term_id = p_term_id and d.is_active
  on conflict (recruitment_id, name) do nothing;
  get diagnostics v_count = row_count;
  return v_count;
end;
$$;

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
    select a.student_no, lower(p.email) as email, rd.name as department_name, rd.department_lineage_id
    from public.recruitment_results r
    join public.recruitment_applications a on a.id = r.application_id
    join public.profiles p on p.id = a.user_id
    join public.recruitment_departments rd on rd.id = r.department_id
    where r.recruitment_id = p_id and r.result = 'PASSED' and a.status = 'SUBMITTED'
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
