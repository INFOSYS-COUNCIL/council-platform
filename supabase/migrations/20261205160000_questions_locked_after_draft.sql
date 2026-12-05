-- 지원서 질문은 공고가 작성 중(DRAFT)일 때만 고친다(사용 피드백).
--   게시한 뒤에는 추가·수정·삭제·순서 바꾸기·불러오기를 모두 막는다. 어느 함수로 들어와도 막히도록 표에 트리거로 둔다.
--   공고 자체를 지울 때(연쇄 삭제)는 공고 행이 이미 없으므로 막지 않는다.

create function private.lock_questions_after_draft()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if exists (
    select 1 from public.recruitments
    where id = coalesce(new.recruitment_id, old.recruitment_id) and status <> 'DRAFT'
  ) then
    raise exception '게시한 공고의 지원서 질문은 고칠 수 없습니다.' using errcode = '55000';
  end if;
  return coalesce(new, old);
end;
$$;
revoke all on function private.lock_questions_after_draft() from public;

create trigger recruitment_questions_locked_after_draft
  before insert or update or delete on public.recruitment_questions
  for each row execute function private.lock_questions_after_draft();
