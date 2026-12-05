-- 제목을 안 고친 질문(빈 제목이나 기본값 '제목 없는 질문')이 있으면 공고를 게시하지 못한다. 게시 뒤에는 질문을 못 고치므로 학생에게 그대로 보이게 된다.
create or replace function public.set_recruitment_status(p_id uuid, p_action text)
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
    if exists (select 1 from public.recruitment_questions
               where recruitment_id = p_id and btrim(label) in ('', '제목 없는 질문')) then
      raise exception '제목 없는 질문이 있습니다. 질문 제목을 적은 뒤 게시해 주세요.' using errcode = '55000';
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
