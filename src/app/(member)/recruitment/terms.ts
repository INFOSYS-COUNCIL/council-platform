import type { createClient } from "@/lib/supabase/server";

// 모집 대상으로 고를 수 있는 기수: 진행 중·준비 중
export async function termOptions(
  supabase: Awaited<ReturnType<typeof createClient>>,
) {
  const { data } = await supabase
    .from("terms")
    .select("id, name, status, generation")
    .in("status", ["ACTIVE", "DRAFT"])
    .order("status");
  return (data ?? []).map((t) => ({
    value: t.id,
    label: `${t.generation ? `제 ${t.generation}대 · ` : ""}${t.name} (${t.status === "ACTIVE" ? "지금" : "준비 중"})`,
  }));
}
