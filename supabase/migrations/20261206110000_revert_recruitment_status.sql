-- 모집 상태를 한 단계씩 되돌린다: 결과 공개(예정) → 면접 중, 마감 → 접수 중(새 마감 시각), 게시 → 작성 중(지원서가 없을 때)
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
  elsif p_action = 'unpublish_results' then
    -- 면접 중으로 돌아가 결과·면접 기록을 다시 고친다. 지원자에게서는 결과가 다시 숨겨진다
    if v.results_published_at is null then
      raise exception '결과를 공개하지 않은 공고입니다.' using errcode = '55000';
    end if;
    update public.recruitments set results_published_at = null where id = p_id;
  elsif p_action = 'unpublish' then
    if v.status <> 'PUBLISHED' or v.results_published_at is not null then
      raise exception '게시 중인 공고만 작성 중으로 되돌릴 수 있습니다.' using errcode = '55000';
    end if;
    if exists (select 1 from public.recruitment_applications where recruitment_id = p_id) then
      raise exception '지원서가 있는 공고는 작성 중으로 되돌릴 수 없습니다.' using errcode = '55000';
    end if;
    update public.recruitments set status = 'DRAFT' where id = p_id;
  else
    raise exception '알 수 없는 요청입니다.' using errcode = '22023';
  end if;
end;
$$;

-- 마감한 공고의 접수를 새 마감 시각까지 다시 연다(결과를 공개하기 전에만)
create function public.reopen_recruitment(p_id uuid, p_ends_at timestamptz)
returns void language plpgsql volatile security definer set search_path = '' as $$
declare
  v public.recruitments%rowtype := private.lock_open_recruitment(p_id);
begin
  if v.status <> 'PUBLISHED' or v.ends_at > now() or v.results_published_at is not null then
    raise exception '마감한(결과 공개 전) 공고만 접수를 다시 열 수 있습니다.' using errcode = '55000';
  end if;
  if p_ends_at is null or p_ends_at <= now() then
    raise exception '새 마감 시각은 지금보다 뒤여야 합니다.' using errcode = '22023';
  end if;
  update public.recruitments set ends_at = p_ends_at where id = p_id;
end;
$$;

revoke all on function public.reopen_recruitment(uuid, timestamptz) from public, anon;
grant execute on function public.reopen_recruitment(uuid, timestamptz) to authenticated;
