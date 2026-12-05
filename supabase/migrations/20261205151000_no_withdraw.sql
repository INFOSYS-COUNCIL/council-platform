-- 지원 취소를 없앤다. 지원자는 마감 전까지 지원서를 수정만 할 수 있다(이미 취소된 지원서는 기록으로 남는다).
drop function public.withdraw_recruitment_application(uuid);
