import type { Metadata } from "next";
import { Suspense } from "react";
import { ActionForm } from "@/components/ui/action-form";
import { Alert } from "@/components/ui/alert";
import { EmptyState } from "@/components/ui/empty-state";
import { DialogButton } from "@/components/ui/dialog-button";
import { SelectField, TextField } from "@/components/ui/form-field";
import { ManageMenu } from "@/components/ui/manage-menu";
import { PageHeader } from "@/components/ui/page-header";
import { ViewSelect } from "@/components/ui/select-menu";
import { ADMIN_ROUTES } from "@/lib/admin/routes";
import { requireMember } from "@/lib/auth/session";
import { createClient } from "@/lib/supabase/server";
import {
  addPastTerm,
  createContact,
  deleteContact,
  updateContact,
} from "./actions";

export const metadata: Metadata = { title: "학생회 연락망" };
const ROUTE = ADMIN_ROUTES.contacts;

type Contact = {
  id: string;
  name: string;
  department: string;
  position: string;
  phone: string;
  email: string;
  memo: string;
};

export default function Page(props: PageProps<"/admin/contacts">) {
  return (
    <div className="min-w-0 space-y-6">
      <PageHeader
        icon="user"
        title="학생회 연락망"
        description="기수별로 학생회 사람들의 연락처를 적어 둡니다. 지금 기수 회장단만 보고 고칩니다."
      />
      <Suspense fallback={<p role="status">불러오는 중…</p>}>
        <Content searchParams={props.searchParams} />
      </Suspense>
    </div>
  );
}

// 등록·수정 폼의 칸. 수정할 때는 기존 값을 채운다
function ContactFields({ c, idPrefix }: { c?: Contact; idPrefix: string }) {
  return (
    <div className="grid gap-3 sm:grid-cols-2">
      <TextField
        id={`${idPrefix}-name`}
        label="이름"
        name="name"
        required
        maxLength={30}
        defaultValue={c?.name}
      />
      <TextField
        id={`${idPrefix}-phone`}
        label="전화번호"
        name="phone"
        type="tel"
        inputMode="tel"
        placeholder="010-0000-0000"
        defaultValue={c?.phone}
      />
      <TextField
        id={`${idPrefix}-department`}
        label="소속"
        name="department"
        maxLength={30}
        placeholder="예: 사무국"
        defaultValue={c?.department}
      />
      <TextField
        id={`${idPrefix}-position`}
        label="직책"
        name="position"
        maxLength={30}
        placeholder="예: 국장"
        defaultValue={c?.position}
      />
      <TextField
        id={`${idPrefix}-email`}
        label="이메일"
        name="email"
        type="email"
        defaultValue={c?.email}
      />
      <TextField
        id={`${idPrefix}-memo`}
        label="메모"
        name="memo"
        maxLength={200}
        defaultValue={c?.memo}
      />
    </div>
  );
}

async function Content({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const membership = await requireMember(ROUTE.href, ROUTE.roles);
  const params = await searchParams;
  const supabase = await createClient();
  const { data: terms, error: termsError } = await supabase
    .from("terms")
    .select("id, name, status, generation")
    .neq("status", "DRAFT")
    .order("generation", { ascending: false, nullsFirst: false })
    .order("starts_on", { ascending: false, nullsFirst: false });
  const termId = terms?.some((t) => t.id === params.term)
    ? String(params.term)
    : membership.termId;
  const { data: contacts, error } = await supabase
    .from("council_contacts")
    .select("id, name, department, position, phone, email, memo")
    .eq("term_id", termId)
    .order("department")
    .order("name");
  if (termsError || error)
    return <Alert>연락망을 불러오지 못했습니다. 다시 시도해 주세요.</Alert>;
  const termOptions = (terms ?? []).map((t) => ({
    value: t.id,
    label: `${t.generation ? `제 ${t.generation}대 · ` : ""}${t.name}${t.status === "ACTIVE" ? " (지금)" : ""}`,
  }));
  const activeGeneration =
    terms?.find((t) => t.status === "ACTIVE")?.generation ?? null;

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <ViewSelect
          label="기수"
          icon="calendar"
          value={termId}
          options={termOptions.map((t) => ({
            ...t,
            href: `${ROUTE.href}?term=${t.value}`,
          }))}
        />
        <div className="flex flex-wrap gap-2">
          <DialogButton label="+ 지난 기수 추가" title="지난 기수 추가">
            <ActionForm action={addPastTerm} submitLabel="기수 추가">
              <p className="text-sm text-muted">
                이 사이트가 생기기 전 기수를 연락망 기록용으로 추가합니다. 이미
                끝난 기수로 만들어지고, 구성원 등 다른 정보는 생기지 않습니다.
              </p>
              <TextField
                id="past-name"
                label="기수 이름"
                name="name"
                required
                maxLength={50}
                placeholder="예: 2024 학생회"
              />
              <TextField
                id="past-generation"
                label="기수 번호"
                name="generation"
                type="number"
                required
                min={1}
                max={activeGeneration ? activeGeneration - 1 : 999}
                hint={
                  activeGeneration
                    ? `지금 기수(제 ${activeGeneration}대)보다 작은 번호`
                    : "화면에 제 N대로 보입니다."
                }
              />
            </ActionForm>
          </DialogButton>
          <DialogButton label="+ 등록" title="연락처 등록">
            <ActionForm action={createContact} submitLabel="등록">
              <SelectField
                id="new-term"
                label="기수"
                name="termId"
                required
                options={termOptions}
                defaultValue={termId}
              />
              <ContactFields idPrefix="new" />
            </ActionForm>
          </DialogButton>
        </div>
      </div>

      {!contacts || contacts.length === 0 ? (
        <EmptyState
          title="등록된 연락처가 없습니다"
          description="등록 버튼으로 이 기수의 연락처를 등록해 주세요."
        />
      ) : (
        <div
          role="region"
          aria-label="연락망 표"
          tabIndex={0}
          className="max-w-full overflow-x-auto rounded-xl border border-zinc-200 bg-surface dark:border-zinc-800"
        >
          <p className="px-3 pt-3 text-sm text-muted">{contacts.length}명</p>
          <table className="w-full text-left text-sm">
            <thead>
              <tr>
                {[
                  "이름",
                  "소속",
                  "직책",
                  "전화번호",
                  "이메일",
                  "메모",
                  "관리",
                ].map((h) => (
                  <th
                    key={h}
                    scope="col"
                    className="whitespace-nowrap border-b border-zinc-200 px-3 py-2 dark:border-zinc-800"
                  >
                    {h}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {contacts.map((c) => (
                <tr
                  key={c.id}
                  className="border-b border-zinc-200 last:border-b-0 dark:border-zinc-800"
                >
                  <th
                    scope="row"
                    className="whitespace-nowrap px-3 py-2 font-medium"
                  >
                    {c.name}
                  </th>
                  <td className="whitespace-nowrap px-3 py-2">
                    {c.department || "—"}
                  </td>
                  <td className="whitespace-nowrap px-3 py-2">
                    {c.position || "—"}
                  </td>
                  <td className="whitespace-nowrap px-3 py-2 tabular-nums">
                    {c.phone ? (
                      <a href={`tel:${c.phone}`} className="underline">
                        {c.phone}
                      </a>
                    ) : (
                      "—"
                    )}
                  </td>
                  <td className="whitespace-nowrap px-3 py-2">
                    {c.email ? (
                      <a href={`mailto:${c.email}`} className="underline">
                        {c.email}
                      </a>
                    ) : (
                      "—"
                    )}
                  </td>
                  <td className="min-w-32 px-3 py-2 text-muted">
                    {c.memo || "—"}
                  </td>
                  <td className="px-3 py-2">
                    <ManageMenu
                      title="연락처 관리"
                      subtitle={c.name}
                      items={[
                        {
                          key: "edit",
                          label: "수정",
                          wide: true,
                          content: (
                            <ActionForm
                              action={updateContact}
                              submitLabel="수정 저장"
                            >
                              <input type="hidden" name="id" value={c.id} />
                              <ContactFields c={c} idPrefix={c.id} />
                            </ActionForm>
                          ),
                        },
                        {
                          key: "delete",
                          label: "삭제",
                          danger: true,
                          content: (
                            <ActionForm
                              action={deleteContact}
                              submitLabel="삭제"
                            >
                              <p className="text-sm">
                                이 연락처를 지웁니다. 되돌릴 수 없습니다.
                              </p>
                              <input type="hidden" name="id" value={c.id} />
                            </ActionForm>
                          ),
                        },
                      ]}
                    />
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
