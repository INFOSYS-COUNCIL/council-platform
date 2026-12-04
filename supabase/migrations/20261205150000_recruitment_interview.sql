-- 학생회 모집(PR 2): 면접 관리.
--   면접 질문: 공고마다 공통 질문과 모집 국별 질문을 회장단이 만든다.
--   면접 일정: 지원서마다 시각·장소를 회장단이 정한다. 지원자는 자기 일정을 본다.
--   면접 기록: 지원서를 볼 수 있는 사람(회장단·열람자·그 국 국장)이 질문마다 자기 기록을 남기고, 서로의 기록을 본다.
--   기타 질문: 면접관이 지원자 한 명에게만 묻는 질문을 그 자리에서 더한다.
--   면접 완료 표시는 면접관 누구나 한다. 합격·불합격은 기존 결과(recruitment_results)를 그대로 쓴다.

create table public.recruitment_interview_questions (
  id uuid primary key default gen_random_uuid(),
  recruitment_id uuid not null references public.recruitments (id) on delete restrict,
  -- 둘 다 비어 있으면 공통 질문. department_id: 국별 질문, application_id: 그 지원자에게만 묻는 기타 질문
  department_id uuid,
  application_id uuid,
  label text not null,
  sort_order integer not null default 0,
  created_at timestamptz not null default now(),
  constraint recruitment_interview_questions_label check (length(trim(label)) between 1 and 300),
  constraint recruitment_interview_questions_rid_id_key unique (recruitment_id, id),
  constraint recruitment_interview_questions_scope check (department_id is null or application_id is null),
  constraint recruitment_interview_questions_application foreign key (recruitment_id, application_id)
    references public.recruitment_applications (recruitment_id, id) on delete restrict,
  constraint recruitment_interview_questions_department foreign key (recruitment_id, department_id)
    references public.recruitment_departments (recruitment_id, id) on delete restrict
);

create table public.recruitment_interviews (
  application_id uuid primary key,
  recruitment_id uuid not null,
  scheduled_at timestamptz,
  location text not null default '',
  done_at timestamptz,
  updated_by uuid not null references public.profiles (id) on delete restrict,
  updated_at timestamptz not null default now(),
  constraint recruitment_interviews_location check (length(location) <= 100),
  constraint recruitment_interviews_application foreign key (recruitment_id, application_id)
    references public.recruitment_applications (recruitment_id, id) on delete restrict
);

create table public.recruitment_interview_notes (
  application_id uuid not null,
  recruitment_id uuid not null,
  question_id uuid not null,
  interviewer_id uuid not null references public.profiles (id) on delete restrict,
  body text not null,
  updated_at timestamptz not null default now(),
  primary key (application_id, question_id, interviewer_id),
  constraint recruitment_interview_notes_body check (length(trim(body)) between 1 and 2000),
  constraint recruitment_interview_notes_application foreign key (recruitment_id, application_id)
    references public.recruitment_applications (recruitment_id, id) on delete restrict,
  constraint recruitment_interview_notes_question foreign key (recruitment_id, question_id)
    references public.recruitment_interview_questions (recruitment_id, id) on delete restrict
);

create index recruitment_interview_questions_rid on public.recruitment_interview_questions (recruitment_id);
create index recruitment_interviews_rid on public.recruitment_interviews (recruitment_id);
create index recruitment_interview_notes_rid on public.recruitment_interview_notes (recruitment_id);

-- 면접관: 회장단·열람자, 또는 이 공고 모집 국과 같은 이름 국의 진행 중 기수 국장
create function private.can_interview(p_recruitment_id uuid)
returns boolean language sql stable security definer set search_path = '' as $$
  select private.can_review_recruitment(p_recruitment_id) or exists (
    select 1
    from public.recruitment_departments rd
    join private.current_membership(private.active_term_id()) cm on cm.role = 'DIRECTOR'
    join public.departments d on d.id = cm.department_id
    where rd.recruitment_id = p_recruitment_id and rd.name = d.name
  )
$$;
revoke all on function private.can_interview(uuid) from public;
grant execute on function private.can_interview(uuid) to authenticated;

alter table public.recruitment_interview_questions enable row level security;
alter table public.recruitment_interviews enable row level security;
alter table public.recruitment_interview_notes enable row level security;

grant select on public.recruitment_interview_questions, public.recruitment_interviews,
  public.recruitment_interview_notes to authenticated;
grant all on public.recruitment_interview_questions, public.recruitment_interviews,
  public.recruitment_interview_notes to service_role;

create policy "recruitment interview questions: interviewers" on public.recruitment_interview_questions
  for select to authenticated using (
    case when application_id is null then private.can_interview(recruitment_id)
    else private.can_view_application(application_id) end
  );
create policy "recruitment interviews: viewers or own" on public.recruitment_interviews
  for select to authenticated using (
    private.can_view_application(application_id)
    or exists (select 1 from public.recruitment_applications a where a.id = application_id and a.user_id = (select auth.uid()))
  );
create policy "recruitment interview notes: viewers" on public.recruitment_interview_notes
  for select to authenticated using (private.can_view_application(application_id));

-- ---------------------------------------------------------------------
-- 회장단: 면접 질문
-- ---------------------------------------------------------------------

-- p_id가 없으면 새로 만든다(그 묶음의 맨 뒤). 국·지원서가 모두 비어 있으면 공통 질문.
-- 공통·국별 질문은 회장단이, 기타 질문(p_application_id)은 그 지원서를 볼 수 있는 면접관이 만든다
create function private.require_interview_question_editor(p_recruitment_id uuid, p_application_id uuid)
returns void language plpgsql volatile security definer set search_path = '' as $$
declare
  v_app public.recruitment_applications%rowtype;
begin
  if p_application_id is null then
    perform private.lock_open_recruitment(p_recruitment_id);
    return;
  end if;
  if not private.can_view_application(p_application_id) then
    raise exception '이 지원서에 질문을 더할 권한이 없습니다.' using errcode = '42501';
  end if;
  v_app := private.lock_interview_application(p_application_id);
  if v_app.recruitment_id <> p_recruitment_id then
    raise exception '이 공고의 지원서가 아닙니다.' using errcode = '22023';
  end if;
end;
$$;
revoke all on function private.require_interview_question_editor(uuid, uuid) from public;

create function public.save_recruitment_interview_question(
  p_recruitment_id uuid, p_id uuid, p_department_id uuid, p_application_id uuid, p_label text
)
returns uuid language plpgsql volatile security definer set search_path = '' as $$
declare
  v_id uuid;
  v_old public.recruitment_interview_questions%rowtype;
begin
  if p_id is not null then
    select * into v_old from public.recruitment_interview_questions where id = p_id and recruitment_id = p_recruitment_id;
    if not found then
      raise exception '면접 질문을 찾지 못했습니다.' using errcode = '22023';
    end if;
    perform private.require_interview_question_editor(p_recruitment_id, v_old.application_id);
  else
    perform private.require_interview_question_editor(p_recruitment_id, p_application_id);
    if p_department_id is not null and (p_application_id is not null or not exists (
      select 1 from public.recruitment_departments where id = p_department_id and recruitment_id = p_recruitment_id
    )) then
      raise exception '이 공고의 모집 국을 골라 주세요.' using errcode = '22023';
    end if;
  end if;
  begin
    if p_id is null then
      insert into public.recruitment_interview_questions (recruitment_id, department_id, application_id, label, sort_order)
      values (p_recruitment_id, p_department_id, p_application_id, trim(p_label), coalesce((
        select max(sort_order) + 1 from public.recruitment_interview_questions
        where recruitment_id = p_recruitment_id and department_id is not distinct from p_department_id
          and application_id is not distinct from p_application_id
      ), 0))
      returning id into v_id;
    else
      update public.recruitment_interview_questions set label = trim(p_label) where id = p_id
      returning id into v_id;
    end if;
  exception when check_violation then
    raise exception '질문은 1~300자로 입력해 주세요.' using errcode = '23514';
  end;
  return v_id;
end;
$$;

-- 같은 묶음(공통 또는 같은 국) 안에서 한 칸 옮긴다
create function public.move_recruitment_interview_question(p_id uuid, p_up boolean)
returns void language plpgsql volatile security definer set search_path = '' as $$
declare
  v_q public.recruitment_interview_questions%rowtype;
  v_pos integer;
  v_other uuid;
begin
  select * into v_q from public.recruitment_interview_questions where id = p_id;
  perform private.require_interview_question_editor(v_q.recruitment_id, v_q.application_id);
  update public.recruitment_interview_questions q set sort_order = o.n
  from (
    select id, row_number() over (order by sort_order, created_at, id) as n
    from public.recruitment_interview_questions
    where recruitment_id = v_q.recruitment_id and department_id is not distinct from v_q.department_id
      and application_id is not distinct from v_q.application_id
  ) o
  where q.id = o.id;
  select sort_order into v_pos from public.recruitment_interview_questions where id = p_id;
  select id into v_other from public.recruitment_interview_questions
  where recruitment_id = v_q.recruitment_id and department_id is not distinct from v_q.department_id
    and application_id is not distinct from v_q.application_id and sort_order = v_pos + case when p_up then -1 else 1 end;
  if v_other is null then
    return;
  end if;
  update public.recruitment_interview_questions set sort_order = v_pos where id = v_other;
  update public.recruitment_interview_questions set sort_order = v_pos + case when p_up then -1 else 1 end where id = p_id;
end;
$$;

create function public.delete_recruitment_interview_question(p_id uuid)
returns void language plpgsql volatile security definer set search_path = '' as $$
declare
  v_q public.recruitment_interview_questions%rowtype;
begin
  select * into v_q from public.recruitment_interview_questions where id = p_id;
  perform private.require_interview_question_editor(v_q.recruitment_id, v_q.application_id);
  begin
    delete from public.recruitment_interview_questions where id = p_id;
  exception when foreign_key_violation then
    raise exception '이미 기록이 남은 질문이라 지울 수 없습니다.' using errcode = '23503';
  end;
end;
$$;

-- 지난 공고의 면접 질문을 가져온다. 국별 질문은 같은 이름의 모집 국이 있을 때만 가져오고,
-- 같은 묶음에 같은 질문이 있으면 건너뛴다. 가져온 개수를 돌려준다
create function public.import_recruitment_interview_questions(p_recruitment_id uuid, p_source_id uuid)
returns integer language plpgsql volatile security definer set search_path = '' as $$
declare
  v_count integer;
begin
  perform private.lock_open_recruitment(p_recruitment_id);
  with src as (
    select q.label, q.sort_order, q.created_at, nd.id as department_id
    from public.recruitment_interview_questions q
    left join public.recruitment_departments sd on sd.id = q.department_id
    left join public.recruitment_departments nd on nd.recruitment_id = p_recruitment_id and nd.name = sd.name
    where q.recruitment_id = p_source_id and p_source_id <> p_recruitment_id and q.application_id is null
      and (q.department_id is null or nd.id is not null)
      and not exists (
        select 1 from public.recruitment_interview_questions e
        where e.recruitment_id = p_recruitment_id and e.application_id is null
          and e.department_id is not distinct from nd.id and e.label = q.label
      )
  )
  insert into public.recruitment_interview_questions (recruitment_id, department_id, label, sort_order)
  select p_recruitment_id, department_id, label,
    coalesce((
      select max(e.sort_order) from public.recruitment_interview_questions e
      where e.recruitment_id = p_recruitment_id and e.application_id is null
        and e.department_id is not distinct from src.department_id
    ), -1) + row_number() over (partition by department_id order by sort_order, created_at)
  from src;
  get diagnostics v_count = row_count;
  return v_count;
end;
$$;

-- ---------------------------------------------------------------------
-- 일정(회장단)·완료 표시·기록(면접관)
-- ---------------------------------------------------------------------

create function private.lock_interview_application(p_application_id uuid)
returns public.recruitment_applications language plpgsql volatile security definer set search_path = '' as $$
declare
  v public.recruitment_applications%rowtype;
begin
  select * into v from public.recruitment_applications where id = p_application_id;
  if not found or v.status <> 'SUBMITTED' then
    raise exception '제출된 지원서가 아닙니다.' using errcode = '55000';
  end if;
  if exists (select 1 from public.recruitments where id = v.recruitment_id and status = 'CANCELED') then
    raise exception '취소된 공고입니다.' using errcode = '55000';
  end if;
  return v;
end;
$$;
revoke all on function private.lock_interview_application(uuid) from public;

create function public.save_recruitment_interview(p_application_id uuid, p_scheduled_at timestamptz, p_location text)
returns void language plpgsql volatile security definer set search_path = '' as $$
declare
  v_app public.recruitment_applications%rowtype;
begin
  perform private.require_recruitment_manager();
  v_app := private.lock_interview_application(p_application_id);
  begin
    insert into public.recruitment_interviews (application_id, recruitment_id, scheduled_at, location, updated_by)
    values (p_application_id, v_app.recruitment_id, p_scheduled_at, trim(coalesce(p_location, '')), (select auth.uid()))
    on conflict (application_id) do update
      set scheduled_at = excluded.scheduled_at, location = excluded.location,
          updated_by = excluded.updated_by, updated_at = now();
  exception when check_violation then
    raise exception '장소는 100자까지 적을 수 있습니다.' using errcode = '23514';
  end;
end;
$$;

create function public.set_recruitment_interview_done(p_application_id uuid, p_done boolean)
returns void language plpgsql volatile security definer set search_path = '' as $$
declare
  v_app public.recruitment_applications%rowtype;
begin
  if not private.can_view_application(p_application_id) then
    raise exception '이 지원서의 면접을 다룰 권한이 없습니다.' using errcode = '42501';
  end if;
  v_app := private.lock_interview_application(p_application_id);
  insert into public.recruitment_interviews (application_id, recruitment_id, done_at, updated_by)
  values (p_application_id, v_app.recruitment_id, case when p_done then now() end, (select auth.uid()))
  on conflict (application_id) do update
    set done_at = case when p_done then coalesce(public.recruitment_interviews.done_at, now()) end,
        updated_by = excluded.updated_by, updated_at = now();
end;
$$;

-- 내 기록을 저장한다. 비우면 지운다
create function public.save_recruitment_interview_note(p_application_id uuid, p_question_id uuid, p_body text)
returns void language plpgsql volatile security definer set search_path = '' as $$
declare
  v_app public.recruitment_applications%rowtype;
begin
  if not private.can_view_application(p_application_id) then
    raise exception '이 지원서에 면접 기록을 남길 권한이 없습니다.' using errcode = '42501';
  end if;
  v_app := private.lock_interview_application(p_application_id);
  if not exists (
    select 1 from public.recruitment_interview_questions where id = p_question_id and recruitment_id = v_app.recruitment_id
  ) then
    raise exception '이 공고의 면접 질문이 아닙니다.' using errcode = '22023';
  end if;
  if length(trim(coalesce(p_body, ''))) = 0 then
    delete from public.recruitment_interview_notes
    where application_id = p_application_id and question_id = p_question_id and interviewer_id = (select auth.uid());
    return;
  end if;
  begin
    insert into public.recruitment_interview_notes (application_id, recruitment_id, question_id, interviewer_id, body)
    values (p_application_id, v_app.recruitment_id, p_question_id, (select auth.uid()), trim(p_body))
    on conflict (application_id, question_id, interviewer_id) do update
      set body = excluded.body, updated_at = now();
  exception when check_violation then
    raise exception '기록은 2000자까지 적을 수 있습니다.' using errcode = '23514';
  end;
end;
$$;

-- 보드에서 칸을 옮긴다. 면접 전·완료는 결과를 비우고 완료 표시만 바꾼다(결과가 있으면 회장단만).
-- 합격·불합격은 회장단만, 합격 국을 안 주면 1지망 국으로 한다. 결과를 정하면 면접 완료로도 표시한다
create function public.move_recruitment_interview_stage(p_application_id uuid, p_stage text, p_department_id uuid)
returns void language plpgsql volatile security definer set search_path = '' as $$
begin
  if p_stage in ('PASSED', 'FAILED') or exists (select 1 from public.recruitment_results where application_id = p_application_id) then
    perform private.require_recruitment_manager();
  end if;
  case p_stage
    when 'BEFORE', 'DONE' then
      if exists (select 1 from public.recruitment_results where application_id = p_application_id) then
        perform public.set_recruitment_result(p_application_id, null, null);
      end if;
      perform public.set_recruitment_interview_done(p_application_id, p_stage = 'DONE');
    when 'PASSED', 'FAILED' then
      perform public.set_recruitment_result(p_application_id, p_stage::public.recruitment_result,
        case when p_stage = 'PASSED' then coalesce(p_department_id, (
          select department_id from public.recruitment_choices where application_id = p_application_id order by priority limit 1
        )) end);
      perform public.set_recruitment_interview_done(p_application_id, true);
    else
      raise exception '알 수 없는 칸입니다.' using errcode = '22023';
  end case;
end;
$$;

revoke all on function
  public.save_recruitment_interview_question(uuid, uuid, uuid, uuid, text),
  public.move_recruitment_interview_question(uuid, boolean),
  public.delete_recruitment_interview_question(uuid),
  public.import_recruitment_interview_questions(uuid, uuid),
  public.save_recruitment_interview(uuid, timestamptz, text),
  public.set_recruitment_interview_done(uuid, boolean),
  public.save_recruitment_interview_note(uuid, uuid, text),
  public.move_recruitment_interview_stage(uuid, text, uuid)
from public, anon;
grant execute on function
  public.save_recruitment_interview_question(uuid, uuid, uuid, uuid, text),
  public.move_recruitment_interview_question(uuid, boolean),
  public.delete_recruitment_interview_question(uuid),
  public.import_recruitment_interview_questions(uuid, uuid),
  public.save_recruitment_interview(uuid, timestamptz, text),
  public.set_recruitment_interview_done(uuid, boolean),
  public.save_recruitment_interview_note(uuid, uuid, text),
  public.move_recruitment_interview_stage(uuid, text, uuid)
to authenticated;
