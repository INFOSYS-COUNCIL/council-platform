-- 학생회 연락망(사용 피드백): 현 회장단이 기수별로 학생회 사람들의 연락처를 직접 적어 두고 본다.
--   가입·소속과 상관없는 명부다(졸업한 이전 기수 사람도 적을 수 있다).
--   보기·쓰기: 진행 중인 기수의 회장단만. 지난 기수 명부도 지금 회장단이 보고 고친다.

create table public.council_contacts (
  id uuid primary key default gen_random_uuid(),
  term_id uuid not null references public.terms (id) on delete restrict,
  name text not null,
  department text not null default '',
  position text not null default '',
  phone text not null default '',
  email text not null default '',
  memo text not null default '',
  created_by uuid not null default auth.uid() references public.profiles (id) on delete restrict,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),

  constraint council_contacts_name check (length(trim(name)) between 1 and 30),
  constraint council_contacts_text check (length(department) <= 30 and length(position) <= 30 and length(memo) <= 200),
  constraint council_contacts_phone check (phone = '' or phone ~ '^010-[0-9]{4}-[0-9]{4}$'),
  constraint council_contacts_email check (email = '' or email ~ '^[^@\s]+@[^@\s]+\.[^@\s]+$')
);

create index council_contacts_term on public.council_contacts (term_id);

create trigger council_contacts_set_updated_at
  before update on public.council_contacts
  for each row execute function private.set_updated_at();

alter table public.council_contacts enable row level security;
grant select, insert, update, delete on public.council_contacts to authenticated;
grant all on public.council_contacts to service_role;

create policy "council contacts: current executives"
  on public.council_contacts for all
  to authenticated
  using (private.is_executive(private.active_term_id()))
  with check (private.is_executive(private.active_term_id()));

-- 기수별로 고르려면 지금 회장단이 지난 기수 이름도 알아야 한다
create policy "terms: current executives read all"
  on public.terms for select
  to authenticated
  using (private.is_executive(private.active_term_id()));
