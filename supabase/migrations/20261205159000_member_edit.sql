-- 구성원 한 번에 수정(사용 피드백): 이름·학번·전화번호·부서·역할·직책·메모를 한 창에서 고친다.
--   메모는 회장단만 보는 구성원 메모(member_notes)에 둔다. 소속은 같은 기수 구성원 모두가 읽으므로 memberships에 두지 않는다.
--   이메일은 학교 Google 로그인 계정이라 여기서 바꾸지 않는다.

create table public.member_notes (
  membership_id uuid primary key references public.memberships (id) on delete cascade,
  memo text not null default '' check (length(memo) <= 200),
  updated_at timestamptz not null default now()
);

alter table public.member_notes enable row level security;
grant select on public.member_notes to authenticated;

create policy "member notes: executives of that term"
  on public.member_notes for select
  to authenticated
  using (exists (
    select 1 from public.memberships m
    where m.id = membership_id and private.is_executive(m.term_id)
  ));

-- 한 번에 저장한다. 하나라도 실패하면 전부 되돌린다(함수 하나가 한 트랜잭션).
-- p_student_no·p_phone이 null이면 학번·전화번호는 그대로 둔다(본인이 아직 입력하지 않은 사람).
create function public.update_member(
  p_membership_id uuid,
  p_display_name text,
  p_student_no text,
  p_phone text,
  p_role public.member_role,
  p_department_id uuid,
  p_position_id uuid,
  p_memo text
)
returns void
language plpgsql
volatile
security definer
set search_path = ''
as $$
declare
  v_m public.memberships%rowtype;
  v_name text := trim(coalesce(p_display_name, ''));
  v_memo text := trim(coalesce(p_memo, ''));
begin
  -- 권한(그 기수 회장단)·마지막 회장단·부서·국장 중복은 역할 변경 함수가 검사한다
  v_m := public.change_member_role(p_membership_id, p_role, p_department_id, p_position_id);

  if length(v_name) not between 1 and 30 then
    raise exception '이름은 1~30자로 입력해 주세요.' using errcode = '22023';
  end if;
  if length(v_memo) > 200 then
    raise exception '메모는 200자까지 적을 수 있습니다.' using errcode = '22023';
  end if;
  update public.profiles set display_name = v_name where id = v_m.user_id;

  if p_student_no is not null or p_phone is not null then
    perform public.set_member_private_info(v_m.user_id, p_student_no, p_phone);
  end if;

  insert into public.member_notes (membership_id, memo)
  values (v_m.id, v_memo)
  on conflict (membership_id) do update set memo = excluded.memo, updated_at = now();
end;
$$;

revoke execute on function public.update_member(uuid, text, text, text, public.member_role, uuid, uuid, text) from public, anon;
grant execute on function public.update_member(uuid, text, text, text, public.member_role, uuid, uuid, text) to authenticated;
