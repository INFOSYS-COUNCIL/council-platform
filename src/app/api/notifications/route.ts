import { NextResponse } from "next/server";
import { formatDateTime, todayInSeoul } from "@/lib/dates";
import { createClient } from "@/lib/supabase/server";

export type NotificationItem = {
  id: string;
  text: string;
  href: string | null;
  when: string;
  unread: boolean;
};

const NOTIFICATION_TEXT: Record<string, string> = {
  TASK_CREATED: "새 업무",
  TASK_ASSIGNED: "업무 담당자로 배정됐습니다",
  TASK_REVIEW: "업무 검토 요청",
  FINANCE_REVIEW: "재무 문서 1차 검토 요청",
  SUGGESTION_SUBMITTED: "새 건의가 접수됐습니다",
  SUGGESTION_ASSIGNED: "건의가 배정됐습니다",
  SUGGESTION_STATUS: "내 건의의 처리 상태가 바뀌었습니다",
};

// 내 알림과 안 읽은 개수. 알림은 수신자에게만, 제목은 RLS로 볼 수 있을 때만 나온다.
export async function GET() {
  const supabase = await createClient();
  const [list, unread] = await Promise.all([
    supabase
      .from("notifications")
      .select(
        "id, kind, created_at, read_at, task:tasks(id, title), suggestion:suggestions(id, title)",
      )
      .order("created_at", { ascending: false })
      .limit(20),
    supabase
      .from("notifications")
      .select("id", { count: "exact", head: true })
      .is("read_at", null),
  ]);
  if (list.error || unread.error)
    return new NextResponse(null, { status: 500 });

  const today = todayInSeoul();
  const items: NotificationItem[] = list.data.map((n) => {
    const target = n.task ?? n.suggestion;
    const text = NOTIFICATION_TEXT[n.kind] ?? "알림";
    const base = n.task
      ? "/tasks"
      : n.kind === "SUGGESTION_STATUS"
        ? "/suggestions"
        : "/council/suggestions";
    return {
      id: n.id,
      text: target ? `${text}: ${target.title}` : text,
      href: target ? `${base}/${target.id}` : null,
      when: formatDateTime(n.created_at, today),
      unread: n.read_at === null,
    };
  });
  return NextResponse.json(
    { items, unread: unread.count ?? 0 },
    { headers: { "Cache-Control": "private, no-store" } },
  );
}
