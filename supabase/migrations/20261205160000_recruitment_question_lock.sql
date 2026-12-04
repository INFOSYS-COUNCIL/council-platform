-- 지원서 질문은 공고를 게시(확정)한 뒤에는 바꾸지 않는다. 지원자마다 다른 질문에 답하는 일을 막는다.
-- 질문을 바꾸는 모든 함수(저장·순서·삭제·불러오기)가 이 표를 거치므로 트리거 하나로 막는다.
create function private.recruitment_questions_draft_only()
returns trigger language plpgsql security definer set search_path = '' as $$
begin
  if exists (
    select 1 from public.recruitments
    where id = coalesce(new.recruitment_id, old.recruitment_id) and status <> 'DRAFT'
  ) then
    raise exception '게시한 공고의 지원서 질문은 바꿀 수 없습니다.' using errcode = '55000';
  end if;
  return coalesce(new, old);
end;
$$;
revoke all on function private.recruitment_questions_draft_only() from public;

create trigger recruitment_questions_draft_only
  before insert or update or delete on public.recruitment_questions
  for each row execute function private.recruitment_questions_draft_only();
