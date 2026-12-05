-- 학생회 모집(PR 1): 공고 → 지원 → 검토 메모 → 결과 → 결과 공개 → 합격자 가입 승인 명단 등록.
--   국원만 뽑는다. 공고마다 대상 기수(진행 중 또는 준비 중)를 정한다. 지망은 2개까지, 합격 국은 지망 밖도 된다.
--   모집 국은 이름으로 적는다(다음 기수 부서는 넘기고 불러온 뒤에야 생긴다). 명단 등록 때 대상 기수의 같은 이름 국으로 잇는다.
--   권한: 회장단(진행 중 기수) 전부 / 공고별 열람자: 그 공고 지원서 보기·메모 / 국장: 자기 국을 지망한 지원서 보기·메모.
--   지원자는 자기 지원서와, 공개된 뒤의 자기 결과만 본다. 지원서·메모·결과는 지우지 않고 쌓는다.
--   쓰기는 모두 아래 함수로만 한다(표에 직접 쓰는 권한은 주지 않는다).

create type public.recruitment_status as enum ('DRAFT', 'PUBLISHED', 'CANCELED');
-- SINGLE: 객관식(하나 고르기), MULTI: 체크박스(여러 개 고르기). 체크박스 답은 고른 선택지를 줄바꿈으로 이어 저장한다
create type public.recruitment_question_kind as enum ('SHORT', 'LONG', 'LINK', 'SINGLE', 'MULTI');
create type public.recruitment_result as enum ('PASSED', 'FAILED');

create table public.recruitments (
  id uuid primary key default gen_random_uuid(),
  term_id uuid not null references public.terms (id) on delete restrict,
  title text not null,
  description text not null default '',
  starts_at timestamptz not null,
  ends_at timestamptz not null,
  status public.recruitment_status not null default 'DRAFT',
  results_published_at timestamptz,
  created_by uuid not null references public.profiles (id) on delete restrict,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint recruitments_title check (length(trim(title)) between 1 and 100),
  constraint recruitments_description check (length(description) <= 5000),
  constraint recruitments_period check (starts_at < ends_at)
);

create table public.recruitment_departments (
  id uuid primary key default gen_random_uuid(),
  recruitment_id uuid not null references public.recruitments (id) on delete restrict,
  name text not null,
  description text not null default '',
  sort_order integer not null default 0,
  constraint recruitment_departments_name check (length(trim(name)) between 1 and 30),
  constraint recruitment_departments_description check (length(description) <= 500),
  constraint recruitment_departments_name_key unique (recruitment_id, name),
  constraint recruitment_departments_rid_id_key unique (recruitment_id, id)
);

create table public.recruitment_questions (
  id uuid primary key default gen_random_uuid(),
  recruitment_id uuid not null references public.recruitments (id) on delete restrict,
  label text not null,
  description text not null default '',
  kind public.recruitment_question_kind not null default 'LONG',
  required boolean not null default true,
  max_length integer not null default 1000,
  options text[] not null default '{}',
  sort_order integer not null default 0,
  constraint recruitment_questions_options check (
    (kind in ('SINGLE', 'MULTI')) = (cardinality(options) between 1 and 20)
    and (kind in ('SINGLE', 'MULTI') or cardinality(options) = 0)
  ),
  constraint recruitment_questions_label check (length(trim(label)) between 1 and 200),
  constraint recruitment_questions_description check (length(description) <= 500),
  constraint recruitment_questions_max_length check (max_length between 1 and 5000),
  constraint recruitment_questions_rid_id_key unique (recruitment_id, id)
);

create table public.recruitment_applications (
  id uuid primary key default gen_random_uuid(),
  recruitment_id uuid not null references public.recruitments (id) on delete restrict,
  user_id uuid not null references public.profiles (id) on delete restrict,
  -- 지원한 때의 이름·학번·전화번호(나중에 바꿔도 지원서는 그대로)
  name text not null,
  student_no text not null,
  phone text not null,
  status text not null default 'SUBMITTED',
  submitted_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint recruitment_applications_status check (status in ('SUBMITTED', 'WITHDRAWN')),
  constraint recruitment_applications_user_key unique (recruitment_id, user_id),
  constraint recruitment_applications_rid_id_key unique (recruitment_id, id)
);

create table public.recruitment_choices (
  application_id uuid not null,
  recruitment_id uuid not null,
  priority smallint not null,
  department_id uuid not null,
  primary key (application_id, priority),
  constraint recruitment_choices_priority check (priority in (1, 2)),
  constraint recruitment_choices_department_key unique (application_id, department_id),
  constraint recruitment_choices_application foreign key (recruitment_id, application_id)
    references public.recruitment_applications (recruitment_id, id) on delete restrict,
  constraint recruitment_choices_department foreign key (recruitment_id, department_id)
    references public.recruitment_departments (recruitment_id, id) on delete restrict
);

create table public.recruitment_answers (
  application_id uuid not null,
  recruitment_id uuid not null,
  question_id uuid not null,
  question_label text not null,
  answer text not null,
  primary key (application_id, question_id),
  constraint recruitment_answers_application foreign key (recruitment_id, application_id)
    references public.recruitment_applications (recruitment_id, id) on delete restrict,
  constraint recruitment_answers_question foreign key (recruitment_id, question_id)
    references public.recruitment_questions (recruitment_id, id) on delete restrict
);

create table public.recruitment_reviews (
  id uuid primary key default gen_random_uuid(),
  application_id uuid not null references public.recruitment_applications (id) on delete restrict,
  author_id uuid not null references public.profiles (id) on delete restrict,
  body text not null,
  created_at timestamptz not null default now(),
  constraint recruitment_reviews_body check (length(trim(body)) between 1 and 2000)
);

create table public.recruitment_results (
  application_id uuid primary key,
  recruitment_id uuid not null,
  result public.recruitment_result not null,
  department_id uuid,
  decided_by uuid not null references public.profiles (id) on delete restrict,
  decided_at timestamptz not null default now(),
  constraint recruitment_results_department check ((result = 'PASSED') = (department_id is not null)),
  constraint recruitment_results_application foreign key (recruitment_id, application_id)
    references public.recruitment_applications (recruitment_id, id) on delete restrict,
  constraint recruitment_results_department_fk foreign key (recruitment_id, department_id)
    references public.recruitment_departments (recruitment_id, id) on delete restrict
);

create table public.recruitment_viewers (
  recruitment_id uuid not null references public.recruitments (id) on delete restrict,
  user_id uuid not null references public.profiles (id) on delete restrict,
  granted_by uuid not null references public.profiles (id) on delete restrict,
  granted_at timestamptz not null default now(),
  primary key (recruitment_id, user_id)
);

create index recruitment_applications_user on public.recruitment_applications (user_id);
create index recruitment_reviews_application on public.recruitment_reviews (application_id);

create trigger recruitments_set_updated_at before update on public.recruitments
  for each row execute function private.set_updated_at();
create trigger recruitment_applications_set_updated_at before update on public.recruitment_applications
  for each row execute function private.set_updated_at();

-- ---------------------------------------------------------------------
-- 권한 함수
-- ---------------------------------------------------------------------

create function private.can_manage_recruitments()
returns boolean language sql stable security definer set search_path = '' as $$
  select private.is_executive(private.active_term_id())
$$;

-- 회장단이거나 그 공고의 열람자
create function private.can_review_recruitment(p_recruitment_id uuid)
returns boolean language sql stable security definer set search_path = '' as $$
  select private.can_manage_recruitments() or exists (
    select 1 from public.recruitment_viewers v
    where v.recruitment_id = p_recruitment_id and v.user_id = (select auth.uid())
  )
$$;

-- 지원서를 볼 수 있는 사람: 회장단·열람자, 또는 그 지원서가 지망한 국(이름)의 진행 중 기수 국장
create function private.can_view_application(p_application_id uuid)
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
          where c.application_id = a.id and rd.name = d.name
        )
      )
  )
$$;

-- 지원자 본인의 결과이고, 결과가 공개됐다
create function private.is_own_published_result(p_application_id uuid)
returns boolean language sql stable security definer set search_path = '' as $$
  select exists (
    select 1 from public.recruitment_applications a
    join public.recruitments r on r.id = a.recruitment_id
    where a.id = p_application_id and a.user_id = (select auth.uid()) and r.results_published_at is not null
  )
$$;

revoke all on function private.can_manage_recruitments(), private.can_review_recruitment(uuid),
  private.can_view_application(uuid), private.is_own_published_result(uuid) from public;
grant execute on function private.can_manage_recruitments(), private.can_review_recruitment(uuid),
  private.can_view_application(uuid), private.is_own_published_result(uuid) to authenticated;

-- ---------------------------------------------------------------------
-- RLS: 읽기만 연다
-- ---------------------------------------------------------------------

alter table public.recruitments enable row level security;
alter table public.recruitment_departments enable row level security;
alter table public.recruitment_questions enable row level security;
alter table public.recruitment_applications enable row level security;
alter table public.recruitment_choices enable row level security;
alter table public.recruitment_answers enable row level security;
alter table public.recruitment_reviews enable row level security;
alter table public.recruitment_results enable row level security;
alter table public.recruitment_viewers enable row level security;

grant select on public.recruitments, public.recruitment_departments, public.recruitment_questions,
  public.recruitment_applications, public.recruitment_choices, public.recruitment_answers,
  public.recruitment_reviews, public.recruitment_results, public.recruitment_viewers to authenticated;
grant all on public.recruitments, public.recruitment_departments, public.recruitment_questions,
  public.recruitment_applications, public.recruitment_choices, public.recruitment_answers,
  public.recruitment_reviews, public.recruitment_results, public.recruitment_viewers to service_role;

-- 작성 중 공고는 회장단·열람자만. 게시·취소된 공고는 로그인한 사람 누구나
create policy "recruitments: published or reviewers" on public.recruitments for select to authenticated
  using (status <> 'DRAFT' or private.can_review_recruitment(id));
create policy "recruitment departments: with recruitment" on public.recruitment_departments for select to authenticated
  using (exists (select 1 from public.recruitments r where r.id = recruitment_id));
create policy "recruitment questions: with recruitment" on public.recruitment_questions for select to authenticated
  using (exists (select 1 from public.recruitments r where r.id = recruitment_id));
create policy "recruitment applications: own or reviewers" on public.recruitment_applications for select to authenticated
  using (user_id = (select auth.uid()) or private.can_view_application(id));
create policy "recruitment choices: with application" on public.recruitment_choices for select to authenticated
  using (exists (select 1 from public.recruitment_applications a where a.id = application_id));
create policy "recruitment answers: with application" on public.recruitment_answers for select to authenticated
  using (exists (select 1 from public.recruitment_applications a where a.id = application_id));
create policy "recruitment reviews: reviewers" on public.recruitment_reviews for select to authenticated
  using (private.can_view_application(application_id));
create policy "recruitment results: reviewers or own published" on public.recruitment_results for select to authenticated
  using (private.can_view_application(application_id) or private.is_own_published_result(application_id));
create policy "recruitment viewers: executives or self" on public.recruitment_viewers for select to authenticated
  using (private.can_manage_recruitments() or user_id = (select auth.uid()));

-- ---------------------------------------------------------------------
-- 회장단: 공고·모집 국·질문
-- ---------------------------------------------------------------------

create function private.require_recruitment_manager()
returns void language plpgsql stable security definer set search_path = '' as $$
begin
  if not private.can_manage_recruitments() then
    raise exception '회장단만 모집을 관리할 수 있습니다.' using errcode = '42501';
  end if;
end;
$$;

-- 취소되지 않은 공고를 잠그고 돌려준다
create function private.lock_open_recruitment(p_id uuid)
returns public.recruitments language plpgsql volatile security definer set search_path = '' as $$
declare
  v public.recruitments%rowtype;
begin
  perform private.require_recruitment_manager();
  select * into v from public.recruitments where id = p_id for update;
  if not found then
    raise exception '모집 공고를 찾지 못했습니다.' using errcode = '22023';
  end if;
  if v.status = 'CANCELED' then
    raise exception '취소된 공고는 고칠 수 없습니다.' using errcode = '55000';
  end if;
  return v;
end;
$$;
revoke all on function private.require_recruitment_manager(), private.lock_open_recruitment(uuid) from public;

-- p_id가 없으면 새로 만든다
create function public.save_recruitment(
  p_id uuid, p_term_id uuid, p_title text, p_description text, p_starts_at timestamptz, p_ends_at timestamptz
)
returns uuid language plpgsql volatile security definer set search_path = '' as $$
declare
  v_id uuid := p_id;
begin
  perform private.require_recruitment_manager();
  if not exists (select 1 from public.terms where id = p_term_id and status in ('ACTIVE', 'DRAFT')) then
    raise exception '진행 중이거나 준비 중인 기수만 고를 수 있습니다.' using errcode = '22023';
  end if;
  begin
    if v_id is null then
      insert into public.recruitments (term_id, title, description, starts_at, ends_at, created_by)
      values (p_term_id, trim(p_title), coalesce(p_description, ''), p_starts_at, p_ends_at, (select auth.uid()))
      returning id into v_id;
    else
      perform private.lock_open_recruitment(v_id);
      update public.recruitments
        set term_id = p_term_id, title = trim(p_title), description = coalesce(p_description, ''),
            starts_at = p_starts_at, ends_at = p_ends_at
      where id = v_id;
    end if;
  exception when check_violation then
    raise exception '제목(1~100자)과 기간(시작이 마감보다 앞)을 확인해 주세요.' using errcode = '23514';
  end;
  return v_id;
end;
$$;

create function public.save_recruitment_department(
  p_recruitment_id uuid, p_id uuid, p_name text, p_description text, p_sort_order integer
)
returns uuid language plpgsql volatile security definer set search_path = '' as $$
declare
  v_id uuid := p_id;
begin
  perform private.lock_open_recruitment(p_recruitment_id);
  begin
    if v_id is null then
      insert into public.recruitment_departments (recruitment_id, name, description, sort_order)
      values (p_recruitment_id, trim(p_name), coalesce(trim(p_description), ''), coalesce(p_sort_order, 0))
      returning id into v_id;
    else
      update public.recruitment_departments
        set name = trim(p_name), description = coalesce(trim(p_description), ''), sort_order = coalesce(p_sort_order, 0)
      where id = v_id and recruitment_id = p_recruitment_id;
      if not found then
        raise exception '모집 국을 찾지 못했습니다.' using errcode = '22023';
      end if;
    end if;
  exception
    when unique_violation then
      raise exception '같은 이름의 모집 국이 이미 있습니다.' using errcode = '23505';
    when check_violation then
      raise exception '국 이름은 1~30자, 소개는 500자까지 입력해 주세요.' using errcode = '23514';
  end;
  return v_id;
end;
$$;

create function public.delete_recruitment_department(p_id uuid)
returns void language plpgsql volatile security definer set search_path = '' as $$
declare
  v_rid uuid;
begin
  select recruitment_id into v_rid from public.recruitment_departments where id = p_id;
  perform private.lock_open_recruitment(v_rid);
  begin
    delete from public.recruitment_departments where id = p_id;
  exception when foreign_key_violation then
    raise exception '이미 이 국을 지망하거나 합격한 지원서가 있어 지울 수 없습니다.' using errcode = '23503';
  end;
end;
$$;

-- p_id가 없으면 맨 뒤에 새 질문을 만든다. 선택지는 앞뒤 공백·빈 줄·중복을 걸러 순서대로 둔다(객관식·체크박스만)
create function public.save_recruitment_question(
  p_recruitment_id uuid, p_id uuid, p_label text, p_description text,
  p_kind public.recruitment_question_kind, p_required boolean, p_max_length integer, p_options text[]
)
returns uuid language plpgsql volatile security definer set search_path = '' as $$
declare
  v_id uuid := p_id;
  v_options text[];
begin
  perform private.lock_open_recruitment(p_recruitment_id);
  select coalesce(array_agg(o order by n), '{}') into v_options
  from (
    select distinct on (trim(o)) trim(o) as o, n
    from unnest(case when p_kind in ('SINGLE', 'MULTI') then coalesce(p_options, '{}') else '{}' end) with ordinality u(o, n)
    where trim(o) <> '' order by trim(o), n
  ) x;
  if exists (select 1 from unnest(v_options) o where length(o) > 100 or o like '%' || chr(10) || '%') then
    raise exception '선택지는 한 줄, 100자까지 입력해 주세요.' using errcode = '22023';
  end if;
  if p_kind in ('SINGLE', 'MULTI') and cardinality(v_options) not between 1 and 20 then
    raise exception '선택지를 1~20개 입력해 주세요.' using errcode = '22023';
  end if;
  begin
    if v_id is null then
      insert into public.recruitment_questions (recruitment_id, label, description, kind, required, max_length, options, sort_order)
      select p_recruitment_id, trim(p_label), coalesce(trim(p_description), ''), p_kind, p_required, p_max_length, v_options,
        coalesce(max(sort_order), 0) + 1
      from public.recruitment_questions where recruitment_id = p_recruitment_id
      returning id into v_id;
    else
      update public.recruitment_questions
        set label = trim(p_label), description = coalesce(trim(p_description), ''), kind = p_kind,
            required = p_required, max_length = p_max_length, options = v_options
      where id = v_id and recruitment_id = p_recruitment_id;
      if not found then
        raise exception '질문을 찾지 못했습니다.' using errcode = '22023';
      end if;
    end if;
  exception when check_violation or not_null_violation then
    raise exception '질문(1~200자)과 글자 수(1~5000)를 확인해 주세요.' using errcode = '23514';
  end;
  return v_id;
end;
$$;

-- 질문 순서를 한 칸 위(p_up) 또는 아래로 옮긴다. 먼저 순서 번호를 1부터 다시 매긴다
create function public.move_recruitment_question(p_id uuid, p_up boolean)
returns void language plpgsql volatile security definer set search_path = '' as $$
declare
  v_rid uuid;
  v_pos integer;
  v_other uuid;
begin
  select recruitment_id into v_rid from public.recruitment_questions where id = p_id;
  perform private.lock_open_recruitment(v_rid);
  update public.recruitment_questions q set sort_order = o.n
  from (select id, row_number() over (order by sort_order, id) as n from public.recruitment_questions where recruitment_id = v_rid) o
  where q.id = o.id;
  select sort_order into v_pos from public.recruitment_questions where id = p_id;
  select id into v_other from public.recruitment_questions
  where recruitment_id = v_rid and sort_order = v_pos + case when p_up then -1 else 1 end;
  if v_other is null then
    return;
  end if;
  update public.recruitment_questions set sort_order = v_pos where id = v_other;
  update public.recruitment_questions set sort_order = v_pos + case when p_up then -1 else 1 end where id = p_id;
end;
$$;

create function public.delete_recruitment_question(p_id uuid)
returns void language plpgsql volatile security definer set search_path = '' as $$
declare
  v_rid uuid;
begin
  select recruitment_id into v_rid from public.recruitment_questions where id = p_id;
  perform private.lock_open_recruitment(v_rid);
  begin
    delete from public.recruitment_questions where id = p_id;
  exception when foreign_key_violation then
    raise exception '이미 답한 지원서가 있어 지울 수 없습니다.' using errcode = '23503';
  end;
end;
$$;

-- 불러오기: 모집 국은 고른 기수의 부서 이름에서, 질문은 지난 공고에서 가져온다. 이미 있는 이름·질문은 건너뛴다.
-- 부서는 구성원이었던 기수만 읽을 수 있으므로(RLS) 함수 안에서 읽는다. 가져온 개수를 돌려준다
create function public.import_recruitment_departments(p_recruitment_id uuid, p_term_id uuid)
returns integer language plpgsql volatile security definer set search_path = '' as $$
declare
  v_count integer;
begin
  perform private.lock_open_recruitment(p_recruitment_id);
  insert into public.recruitment_departments (recruitment_id, name, sort_order)
  select p_recruitment_id, left(d.name, 30), d.sort_order
  from public.departments d
  where d.term_id = p_term_id and d.is_active
  on conflict (recruitment_id, name) do nothing;
  get diagnostics v_count = row_count;
  return v_count;
end;
$$;

create function public.import_recruitment_questions(p_recruitment_id uuid, p_source_id uuid)
returns integer language plpgsql volatile security definer set search_path = '' as $$
declare
  v_count integer;
  v_base integer;
begin
  perform private.lock_open_recruitment(p_recruitment_id);
  select coalesce(max(sort_order), 0) into v_base from public.recruitment_questions where recruitment_id = p_recruitment_id;
  insert into public.recruitment_questions (recruitment_id, label, description, kind, required, max_length, options, sort_order)
  select p_recruitment_id, q.label, q.description, q.kind, q.required, q.max_length, q.options, v_base + q.sort_order
  from public.recruitment_questions q
  where q.recruitment_id = p_source_id and p_source_id <> p_recruitment_id
    and not exists (select 1 from public.recruitment_questions e where e.recruitment_id = p_recruitment_id and e.label = q.label);
  get diagnostics v_count = row_count;
  return v_count;
end;
$$;

-- p_action: publish(게시) / close(지금 마감) / cancel(취소)
create function public.set_recruitment_status(p_id uuid, p_action text)
returns void language plpgsql volatile security definer set search_path = '' as $$
declare
  v public.recruitments%rowtype := private.lock_open_recruitment(p_id);
begin
  if p_action = 'publish' then
    if v.status <> 'DRAFT' then
      raise exception '이미 게시한 공고입니다.' using errcode = '55000';
    end if;
    if not exists (select 1 from public.recruitment_departments where recruitment_id = p_id) then
      raise exception '모집 국을 하나 이상 넣어 주세요.' using errcode = '55000';
    end if;
    update public.recruitments set status = 'PUBLISHED' where id = p_id;
  elsif p_action = 'close' then
    if v.status <> 'PUBLISHED' or v.starts_at > now() or v.ends_at <= now() then
      raise exception '접수 중인 공고만 마감할 수 있습니다.' using errcode = '55000';
    end if;
    update public.recruitments set ends_at = now() where id = p_id;
  elsif p_action = 'cancel' then
    update public.recruitments set status = 'CANCELED' where id = p_id;
  else
    raise exception '알 수 없는 요청입니다.' using errcode = '22023';
  end if;
end;
$$;

-- ---------------------------------------------------------------------
-- 지원자
-- ---------------------------------------------------------------------

-- 접수 중인 공고에 지원하거나 지원서를 고친다. p_choices: 1지망, (2지망) 순서의 모집 국 id. p_answers: {질문 id: 답}
create function public.submit_recruitment_application(p_recruitment_id uuid, p_choices uuid[], p_answers jsonb)
returns uuid language plpgsql volatile security definer set search_path = '' as $$
declare
  v_user uuid := (select auth.uid());
  v_name text;
  v_student text;
  v_phone text;
  v_app uuid;
  v_q record;
  v_answer text;
begin
  if not exists (
    select 1 from public.recruitments
    where id = p_recruitment_id and status = 'PUBLISHED' and now() >= starts_at and now() < ends_at
  ) then
    raise exception '접수 중인 모집이 아닙니다.' using errcode = '55000';
  end if;
  select coalesce(nullif(trim(p.display_name), ''), split_part(p.email, '@', 1)), pp.student_no, pp.phone
    into v_name, v_student, v_phone
  from public.profiles p join public.profile_private pp on pp.user_id = p.id
  where p.id = v_user;
  if v_student is null then
    raise exception '먼저 내 정보(이름·학번·전화번호)를 입력해 주세요.' using errcode = '55000';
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
    if v_q.required and v_answer = '' then
      raise exception '"%"에 답해 주세요.', v_q.label using errcode = '22023';
    end if;
    if v_q.kind = 'SINGLE' and v_answer <> '' and not (v_answer = any (v_q.options)) then
      raise exception '"%"의 선택지에서 골라 주세요.', v_q.label using errcode = '22023';
    end if;
    if v_q.kind = 'MULTI' and v_answer <> '' and exists (
      select 1 from unnest(string_to_array(v_answer, chr(10))) a where not (a = any (v_q.options))
    ) then
      raise exception '"%"의 선택지에서 골라 주세요.', v_q.label using errcode = '22023';
    end if;
    if v_q.kind not in ('SINGLE', 'MULTI') and length(v_answer) > v_q.max_length then
      raise exception '"%"은(는) %자까지 쓸 수 있습니다.', v_q.label, v_q.max_length using errcode = '22023';
    end if;
    if v_q.kind = 'LINK' and v_answer <> '' and v_answer !~ '^https?://' then
      raise exception '"%"에는 http:// 또는 https://로 시작하는 주소를 넣어 주세요.', v_q.label using errcode = '22023';
    end if;
  end loop;

  insert into public.recruitment_applications (recruitment_id, user_id, name, student_no, phone)
  values (p_recruitment_id, v_user, v_name, v_student, v_phone)
  on conflict (recruitment_id, user_id) do update
    set status = 'SUBMITTED', name = excluded.name, student_no = excluded.student_no, phone = excluded.phone
  returning id into v_app;

  delete from public.recruitment_choices where application_id = v_app;
  insert into public.recruitment_choices (application_id, recruitment_id, priority, department_id)
  select v_app, p_recruitment_id, o.n, o.id from unnest(p_choices) with ordinality o(id, n);

  delete from public.recruitment_answers where application_id = v_app;
  insert into public.recruitment_answers (application_id, recruitment_id, question_id, question_label, answer)
  select v_app, p_recruitment_id, q.id, q.label, trim(coalesce(p_answers ->> q.id::text, ''))
  from public.recruitment_questions q where q.recruitment_id = p_recruitment_id;
  return v_app;
end;
$$;

create function public.withdraw_recruitment_application(p_recruitment_id uuid)
returns void language plpgsql volatile security definer set search_path = '' as $$
begin
  if not exists (
    select 1 from public.recruitments
    where id = p_recruitment_id and status = 'PUBLISHED' and now() >= starts_at and now() < ends_at
  ) then
    raise exception '접수 기간에만 지원을 취소할 수 있습니다.' using errcode = '55000';
  end if;
  update public.recruitment_applications set status = 'WITHDRAWN'
  where recruitment_id = p_recruitment_id and user_id = (select auth.uid()) and status = 'SUBMITTED';
  if not found then
    raise exception '취소할 지원서가 없습니다.' using errcode = '55000';
  end if;
end;
$$;

-- ---------------------------------------------------------------------
-- 검토: 메모(회장단·열람자·국장), 결과(회장단)
-- ---------------------------------------------------------------------

create function public.add_recruitment_review(p_application_id uuid, p_body text)
returns uuid language plpgsql volatile security definer set search_path = '' as $$
declare
  v_id uuid;
begin
  if not private.can_view_application(p_application_id) then
    raise exception '이 지원서에 메모를 남길 권한이 없습니다.' using errcode = '42501';
  end if;
  begin
    insert into public.recruitment_reviews (application_id, author_id, body)
    values (p_application_id, (select auth.uid()), trim(p_body))
    returning id into v_id;
  exception when check_violation then
    raise exception '메모는 1~2000자로 입력해 주세요.' using errcode = '23514';
  end;
  return v_id;
end;
$$;

-- p_result가 null이면 결과를 비운다(미정). 합격이면 그 공고의 어느 모집 국이든 된다(지망 밖도)
create function public.set_recruitment_result(p_application_id uuid, p_result public.recruitment_result, p_department_id uuid)
returns void language plpgsql volatile security definer set search_path = '' as $$
declare
  v_app public.recruitment_applications%rowtype;
begin
  perform private.require_recruitment_manager();
  select * into v_app from public.recruitment_applications where id = p_application_id;
  if not found or v_app.status <> 'SUBMITTED' then
    raise exception '제출된 지원서가 아닙니다.' using errcode = '55000';
  end if;
  if p_result is null then
    delete from public.recruitment_results where application_id = p_application_id;
    return;
  end if;
  if p_result = 'PASSED' and not exists (
    select 1 from public.recruitment_departments where id = p_department_id and recruitment_id = v_app.recruitment_id
  ) then
    raise exception '합격할 모집 국을 골라 주세요.' using errcode = '22023';
  end if;
  insert into public.recruitment_results (application_id, recruitment_id, result, department_id, decided_by)
  values (p_application_id, v_app.recruitment_id, p_result,
    case when p_result = 'PASSED' then p_department_id end, (select auth.uid()))
  on conflict (application_id) do update
    set result = excluded.result, department_id = excluded.department_id,
        decided_by = excluded.decided_by, decided_at = now();
end;
$$;

create function public.publish_recruitment_results(p_id uuid)
returns void language plpgsql volatile security definer set search_path = '' as $$
declare
  v public.recruitments%rowtype := private.lock_open_recruitment(p_id);
begin
  if v.status <> 'PUBLISHED' or v.ends_at > now() then
    raise exception '마감한 공고만 결과를 공개할 수 있습니다.' using errcode = '55000';
  end if;
  update public.recruitments set results_published_at = coalesce(results_published_at, now()) where id = p_id;
end;
$$;

-- 합격자를 대상 기수의 가입 승인 명단에 국원으로 넣는다. 같은 이름 국이 없거나 이미 명단에 있으면 건너뛴다
create function public.register_recruitment_passed(p_id uuid)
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
    select id into v_dept from public.departments
    where term_id = v.term_id and name = v_row.department_name and is_active;
    if v_dept is null then
      v_no_department := v_no_department + 1;
    elsif exists (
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

-- ---------------------------------------------------------------------
-- 열람자(회장단이 공고별로 지정). 진행 중 기수 구성원만
-- ---------------------------------------------------------------------

create function public.add_recruitment_viewer(p_recruitment_id uuid, p_email text)
returns void language plpgsql volatile security definer set search_path = '' as $$
declare
  v_user uuid;
begin
  perform private.lock_open_recruitment(p_recruitment_id);
  select p.id into v_user
  from public.profiles p
  join public.memberships m on m.user_id = p.id and m.term_id = private.active_term_id() and m.is_active
  where lower(p.email) = lower(trim(p_email));
  if v_user is null then
    raise exception '지금 기수 학생회 구성원의 이메일을 입력해 주세요.' using errcode = '22023';
  end if;
  insert into public.recruitment_viewers (recruitment_id, user_id, granted_by)
  values (p_recruitment_id, v_user, (select auth.uid()))
  on conflict do nothing;
end;
$$;

create function public.remove_recruitment_viewer(p_recruitment_id uuid, p_user_id uuid)
returns void language plpgsql volatile security definer set search_path = '' as $$
begin
  perform private.require_recruitment_manager();
  delete from public.recruitment_viewers where recruitment_id = p_recruitment_id and user_id = p_user_id;
end;
$$;

revoke execute on function
  public.save_recruitment(uuid, uuid, text, text, timestamptz, timestamptz),
  public.save_recruitment_department(uuid, uuid, text, text, integer),
  public.delete_recruitment_department(uuid),
  public.save_recruitment_question(uuid, uuid, text, text, public.recruitment_question_kind, boolean, integer, text[]),
  public.move_recruitment_question(uuid, boolean),
  public.delete_recruitment_question(uuid),
  public.import_recruitment_departments(uuid, uuid),
  public.import_recruitment_questions(uuid, uuid),
  public.set_recruitment_status(uuid, text),
  public.submit_recruitment_application(uuid, uuid[], jsonb),
  public.withdraw_recruitment_application(uuid),
  public.add_recruitment_review(uuid, text),
  public.set_recruitment_result(uuid, public.recruitment_result, uuid),
  public.publish_recruitment_results(uuid),
  public.register_recruitment_passed(uuid),
  public.add_recruitment_viewer(uuid, text),
  public.remove_recruitment_viewer(uuid, uuid)
from public, anon;
grant execute on function
  public.save_recruitment(uuid, uuid, text, text, timestamptz, timestamptz),
  public.save_recruitment_department(uuid, uuid, text, text, integer),
  public.delete_recruitment_department(uuid),
  public.save_recruitment_question(uuid, uuid, text, text, public.recruitment_question_kind, boolean, integer, text[]),
  public.move_recruitment_question(uuid, boolean),
  public.delete_recruitment_question(uuid),
  public.import_recruitment_departments(uuid, uuid),
  public.import_recruitment_questions(uuid, uuid),
  public.set_recruitment_status(uuid, text),
  public.submit_recruitment_application(uuid, uuid[], jsonb),
  public.withdraw_recruitment_application(uuid),
  public.add_recruitment_review(uuid, text),
  public.set_recruitment_result(uuid, public.recruitment_result, uuid),
  public.publish_recruitment_results(uuid),
  public.register_recruitment_passed(uuid),
  public.add_recruitment_viewer(uuid, text),
  public.remove_recruitment_viewer(uuid, uuid)
to authenticated;
