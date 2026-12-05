-- 로그인 전 지원자(사용 피드백): 회장단이 지원서를 추가할 때 지원자가 아직 사이트에 로그인한 적 없어도 넣는다.
--   지원서마다 학교 이메일을 둔다. 계정(user_id)은 비워 두었다가, 그 이메일로 처음 로그인해 프로필이 생기면 이어진다.
--   합격자 목록·등록은 계정이 아니라 지원서의 이메일로 한다(로그인 여부와 상관없이 등록된다).
--   회장단이 넣은 지원서의 이름·학번·전화번호는 그 사람이 로그인해 직접 입력한 내 정보가 우선이다(입력·수정할 때마다 맞춘다).
--   학생이 직접 낸 지원서는 지금처럼 낼 때의 정보 그대로 둔다.

alter table public.recruitment_applications add column email text;
update public.recruitment_applications a set email = lower(p.email) from public.profiles p where p.id = a.user_id;
alter table public.recruitment_applications
  alter column email set not null,
  alter column user_id drop not null,
  add constraint recruitment_applications_email_key unique (recruitment_id, email);
-- 회장단이 넣은 지원서: 지원자 본인이 입력한 내 정보를 따른다
alter table public.recruitment_applications add column follows_login_info boolean not null default false;

-- 그 사람이 직접 입력한 이름·학번·전화번호로 회장단이 넣은 지원서를 맞춘다(아직 입력 안 했으면 그대로)
create function private.sync_added_applications(p_user_id uuid)
returns void language sql volatile security definer set search_path = '' as $$
  update public.recruitment_applications a
  set name = coalesce(nullif(trim(p.display_name), ''), a.name),
      student_no = pp.student_no,
      phone = pp.phone,
      updated_at = now()
  from public.profile_private pp
  join public.profiles p on p.id = pp.user_id
  where pp.user_id = p_user_id and a.user_id = p_user_id and a.follows_login_info
    and (a.name, a.student_no, a.phone) is distinct from (coalesce(nullif(trim(p.display_name), ''), a.name), pp.student_no, pp.phone);
$$;
revoke all on function private.sync_added_applications(uuid) from public;

create function private.sync_added_applications_trigger()
returns trigger language plpgsql security definer set search_path = '' as $$
begin
  perform private.sync_added_applications(new.user_id);
  return new;
end;
$$;
revoke all on function private.sync_added_applications_trigger() from public;
create trigger profile_private_sync_added_applications
  after insert or update on public.profile_private
  for each row execute function private.sync_added_applications_trigger();

-- 학생이 직접 낸 지원서처럼 이메일을 안 넘기는 경로는 계정 이메일로 채운다
create function private.fill_application_email()
returns trigger language plpgsql security definer set search_path = '' as $$
begin
  if new.email is null and new.user_id is not null then
    select lower(email) into new.email from public.profiles where id = new.user_id;
  end if;
  return new;
end;
$$;
revoke all on function private.fill_application_email() from public;
create trigger recruitment_applications_fill_email
  before insert on public.recruitment_applications
  for each row execute function private.fill_application_email();

-- 처음 로그인해 프로필이 생기면 그 이메일로 미리 넣어 둔 지원서를 이 계정에 잇는다
create function private.link_pending_applications()
returns trigger language plpgsql security definer set search_path = '' as $$
begin
  update public.recruitment_applications set user_id = new.id
  where user_id is null and email = lower(new.email);
  return new;
end;
$$;
revoke all on function private.link_pending_applications() from public;
create trigger profiles_link_pending_applications
  after insert on public.profiles
  for each row execute function private.link_pending_applications();

create or replace function public.add_recruitment_application(
  p_recruitment_id uuid,
  p_email text,
  p_name text,
  p_student_no text,
  p_phone text,
  p_choices uuid[],
  p_answers jsonb default '{}'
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
  v_email text := lower(trim(coalesce(p_email, '')));
  v_app uuid;
  v_q record;
  v_answer text;
begin
  if v.results_published_at is not null then
    raise exception '결과를 발표한 뒤에는 지원서를 추가할 수 없습니다.' using errcode = '55000';
  end if;
  if not private.is_school_email(v_email) then
    raise exception '학교 이메일(@hanyang.ac.kr)을 입력해 주세요.' using errcode = '22023';
  end if;
  -- 아직 로그인한 적 없으면 계정 없이 이메일로만 둔다(처음 로그인할 때 이어진다)
  select p.id into v_user from public.profiles p where p.email = v_email;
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

  for v_q in select * from public.recruitment_questions where recruitment_id = p_recruitment_id loop
    v_answer := trim(coalesce(p_answers ->> v_q.id::text, ''));
    continue when v_answer = '';
    if v_q.kind = 'SINGLE' and not (v_answer = any (v_q.options)) then
      raise exception '"%"의 선택지에서 골라 주세요.', v_q.label using errcode = '22023';
    end if;
    if v_q.kind = 'MULTI' and exists (
      select 1 from unnest(string_to_array(v_answer, chr(10))) a where not (a = any (v_q.options))
    ) then
      raise exception '"%"의 선택지에서 골라 주세요.', v_q.label using errcode = '22023';
    end if;
    if v_q.kind not in ('SINGLE', 'MULTI') and length(v_answer) > v_q.max_length then
      raise exception '"%"은(는) %자까지 쓸 수 있습니다.', v_q.label, v_q.max_length using errcode = '22023';
    end if;
    if v_q.kind = 'LINK' and v_answer !~ '^https?://' then
      raise exception '"%"에는 http:// 또는 https://로 시작하는 주소를 넣어 주세요.', v_q.label using errcode = '22023';
    end if;
  end loop;

  begin
    insert into public.recruitment_applications (recruitment_id, user_id, email, name, student_no, phone, follows_login_info)
    values (p_recruitment_id, v_user, v_email, trim(p_name), p_student_no, p_phone, true)
    returning id into v_app;
  exception when unique_violation then
    raise exception '이 이메일의 지원서가 이미 있습니다.' using errcode = '23505';
  end;

  insert into public.recruitment_choices (application_id, recruitment_id, priority, department_id)
  select v_app, p_recruitment_id, o.n, o.id from unnest(p_choices) with ordinality o(id, n);
  -- 이미 로그인해 내 정보를 입력한 사람이면 그 정보가 우선이다
  if v_user is not null then
    perform private.sync_added_applications(v_user);
  end if;
  insert into public.recruitment_answers (application_id, recruitment_id, question_id, question_label, answer)
  select v_app, p_recruitment_id, q.id, q.label, trim(coalesce(p_answers ->> q.id::text, ''))
  from public.recruitment_questions q where q.recruitment_id = p_recruitment_id;
  return v_app;
end;
$$;


create or replace function public.recruitment_passed_list(p_id uuid)
returns table (application_id uuid, name text, student_no text, email text, department_id uuid, registered boolean)
language plpgsql stable security definer set search_path = '' as $$
declare
  v_term uuid;
begin
  perform private.require_recruitment_manager();
  select term_id into v_term from public.recruitments where id = p_id;
  return query
  select a.id, a.name, a.student_no, a.email, r.department_id,
    exists (
      select 1 from public.approved_council_accounts c
      where c.term_id = v_term and (c.email = a.email or c.student_no = a.student_no)
    )
  from public.recruitment_results r
  join public.recruitment_applications a on a.id = r.application_id
  where r.recruitment_id = p_id and r.result = 'PASSED' and a.status = 'SUBMITTED'
  order by a.name;
end;
$$;


create or replace function public.register_recruitment_passed(p_id uuid, p_application_ids uuid[] default null)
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
    select a.student_no, a.email, rd.name as department_name, rd.department_lineage_id
    from public.recruitment_results r
    join public.recruitment_applications a on a.id = r.application_id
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

