"use server";

import { updateTag } from "next/cache";
import {
  actionFailure,
  actionSuccess,
  rpcErrorMessage,
  type ActionState,
} from "@/lib/actions/result";
import { ADMIN_ROUTES } from "@/lib/admin/routes";
import { requireMember } from "@/lib/auth/session";
import { SITE_SETTINGS_TAG } from "@/lib/site";
import { createClient } from "@/lib/supabase/server";
import { normalizeBrandColor } from "@/lib/brand";

const ROUTE = ADMIN_ROUTES.settings;

export async function saveLogo(
  _prev: ActionState,
  formData: FormData,
): Promise<ActionState> {
  await requireMember(ROUTE.href, ROUTE.roles);
  const path = String(formData.get("logo_path") ?? "");
  if (path && !/^[0-9a-f-]{36}\/[0-9a-f-]{36}\.(png|jpg|webp)$/.test(path))
    return actionFailure("업로드한 사진을 선택해 주세요.");
  const supabase = await createClient();
  const { error } = await supabase.rpc("set_site_logo", { p_path: path });
  if (error) return actionFailure(rpcErrorMessage(error));
  updateTag(SITE_SETTINGS_TAG);
  return actionSuccess(
    path
      ? "학생회 프로필 사진을 변경했습니다."
      : "기본 프로필 사진으로 변경했습니다.",
  );
}

export async function saveBrandColor(
  _prev: ActionState,
  formData: FormData,
): Promise<ActionState> {
  await requireMember(ROUTE.href, ROUTE.roles);
  const color = normalizeBrandColor(String(formData.get("brand_color") ?? ""));
  if (!color)
    return actionFailure("색상은 #을 포함한 6자리 HEX로 입력해 주세요.");
  const supabase = await createClient();
  const { error } = await supabase.rpc("set_site_brand_color", {
    p_color: color,
  });
  if (error) return actionFailure(rpcErrorMessage(error));
  updateTag(SITE_SETTINGS_TAG);
  return actionSuccess(
    "사이트 대표 색상을 저장했습니다. 모든 사용자에게 적용됩니다.",
  );
}

export async function saveTaskDueSoon(
  _prev: ActionState,
  formData: FormData,
): Promise<ActionState> {
  await requireMember(ROUTE.href, ROUTE.roles);
  const raw = String(formData.get("task_due_soon_days") ?? "").trim();
  const days = Number(raw);
  if (!/^\d+$/.test(raw) || days > 365)
    return actionFailure("마감 임박 기준은 0~365일로 입력해 주세요.");
  const supabase = await createClient();
  const { error } = await supabase.rpc("set_task_due_soon_days", {
    p_days: days,
  });
  if (error) return actionFailure(rpcErrorMessage(error));
  updateTag(SITE_SETTINGS_TAG);
  return actionSuccess(`마감 ${days}일 전부터 마감 임박으로 표시합니다.`);
}

export async function saveCouncilName(
  _prev: ActionState,
  formData: FormData,
): Promise<ActionState> {
  await requireMember(ROUTE.href, ROUTE.roles);
  const name = String(formData.get("council_name") ?? "").trim();
  if (name.length < 1 || name.length > 30)
    return actionFailure("학생회 이름은 1~30자로 입력해 주세요.");
  const rawGeneration = String(formData.get("council_generation") ?? "").trim();
  const generation = rawGeneration === "" ? null : Number(rawGeneration);
  if (
    generation !== null &&
    (!Number.isInteger(generation) || generation < 1 || generation > 999)
  ) {
    return actionFailure("기수는 1~999 사이의 숫자로 입력해 주세요.");
  }
  const supabase = await createClient();
  const { error } = await supabase.rpc("set_council_name", { p_name: name });
  if (error) return actionFailure(rpcErrorMessage(error));
  const { error: generationError } = await supabase.rpc(
    "set_council_generation",
    { p_generation: generation as number },
  );
  if (generationError) return actionFailure(rpcErrorMessage(generationError));
  updateTag(SITE_SETTINGS_TAG);
  return actionSuccess(`이제 "${name}"(으)로 보입니다.`);
}
