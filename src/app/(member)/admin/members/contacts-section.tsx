import type { ReactNode } from "react";
import { ActionForm } from "@/components/ui/action-form";
import { SelectField, TextField } from "@/components/ui/form-field";
import { ManageMenu } from "@/components/ui/manage-menu";
import { ROLE_LABELS, ROLE_ORDER, type MemberRole } from "@/lib/auth/roles";
import { createClient } from "@/lib/supabase/server";
import {
  addPastTerm,
  createContact,
  deleteContact,
  updateContact,
} from "./contact-actions";

// 계정 없이 명단에 직접 적은 사람(council_contacts). 지금 기수 회장단만 RLS로 읽고 고친다
export type Contact = {
  id: string;
  name: string;
  student_no: string;
  role: MemberRole | null;
  department: string;
  position: string;
  phone: string;
  email: string;
  memo: string;
};

export async function readContacts(termId: string) {
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("council_contacts")
    .select(
      "id, name, student_no, role, department, position, phone, email, memo",
    )
    .eq("term_id", termId)
    .order("department")
    .order("name");
  return error ? null : (data as Contact[]);
}

export const matchesContact = (c: Contact, search: string) =>
  `${c.name} ${c.student_no} ${c.department} ${c.email} ${c.memo}`
    .toLocaleLowerCase()
    .includes(search.toLocaleLowerCase());

function ContactFields({ c, idPrefix }: { c?: Contact; idPrefix: string }) {
  return (
    <div className="grid gap-2">
      <TextField
        id={`${idPrefix}-name`}
        label="이름"
        name="name"
        required
        maxLength={30}
        defaultValue={c?.name}
      />
      <TextField
        id={`${idPrefix}-studentNo`}
        label="학번"
        name="studentNo"
        inputMode="numeric"
        maxLength={12}
        defaultValue={c?.student_no}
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
        id={`${idPrefix}-email`}
        label="이메일"
        name="email"
        type="email"
        defaultValue={c?.email}
      />
      <TextField
        id={`${idPrefix}-department`}
        label="부서"
        name="department"
        maxLength={30}
        placeholder="예: 사무국"
        defaultValue={c?.department}
      />
      <SelectField
        id={`${idPrefix}-role`}
        label="역할"
        name="role"
        placeholder="모름"
        options={ROLE_ORDER.map((r) => ({ value: r, label: ROLE_LABELS[r] }))}
        defaultValue={c?.role ?? ""}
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
        id={`${idPrefix}-memo`}
        label="메모"
        name="memo"
        maxLength={200}
        defaultValue={c?.memo}
      />
    </div>
  );
}

// 기수 배지 줄 오른쪽 "추가" 메뉴 하나: 학생회 계정 등록, 지난 기수 기록 추가, 연락처 추가(고른 기수에 직접 적기)
export function NameListButtons({
  termId,
  terms,
  activeGeneration,
  accountForm,
}: {
  termId: string;
  terms: { value: string; label: string }[];
  activeGeneration: number | null;
  accountForm: ReactNode;
}) {
  return (
    <ManageMenu
      title="명단에 추가"
      label="추가"
      icon="plus"
      items={[
        {
          key: "account",
          label: "학생회 계정 등록",
          wide: true,
          content: accountForm,
        },
        {
          key: "contact",
          label: "계정 없는 사람 추가",
          content: (
            <ActionForm action={createContact} submitLabel="추가">
              <p className="text-sm text-muted">
                계정이 없는 사람(이전 기수·졸업생 등)을 고른 기수 명단에 적어
                둡니다.
              </p>
              <SelectField
                id="new-term"
                label="기수"
                name="termId"
                required
                options={terms}
                defaultValue={termId}
              />
              <ContactFields idPrefix="new" />
            </ActionForm>
          ),
        },
        {
          key: "past-term",
          label: "지난 기수 기록 추가",
          content: (
            <ActionForm action={addPastTerm} submitLabel="기수 추가">
              <p className="text-sm text-muted">
                이 사이트가 생기기 전 기수를 기록용으로 추가합니다. 이미 끝난
                기수로 만들어지고, 구성원 등 다른 정보는 생기지 않습니다.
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
                    ? `지금 기수(제${activeGeneration}대)보다 작은 번호`
                    : "화면에 제N대로 보입니다."
                }
              />
            </ActionForm>
          ),
        },
      ]}
    />
  );
}

const cell = "hidden whitespace-nowrap px-4 py-2 md:table-cell";
const link = (href: string, text: string) => (
  <a href={href} className="underline">
    {text}
  </a>
);

// 명단 표의 한 줄(이름 학번 전화번호 이메일 부서 역할 직책 메모 관리). 좁은 화면에서는 이름 칸에 몰아 보인다
export function ContactRow({ c }: { c: Contact }) {
  return (
    <tr className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-2 border-b border-zinc-200 p-4 last:border-b-0 md:table-row md:p-0 dark:border-zinc-800">
      <th scope="row" className="min-w-0 text-left font-medium md:px-4 md:py-4">
        {c.name}
        <span className="mt-2 block text-xs font-normal text-muted md:hidden">
          {[
            c.department,
            c.role && ROLE_LABELS[c.role],
            c.position,
            c.student_no,
          ]
            .filter(Boolean)
            .join(" · ") || "—"}
        </span>
        {c.phone && (
          <a
            href={`tel:${c.phone}`}
            className="mt-2 block text-xs font-normal text-muted tabular-nums md:hidden"
          >
            {c.phone}
          </a>
        )}
        {c.memo && (
          <span className="mt-2 block text-xs font-normal text-muted md:hidden">
            {c.memo}
          </span>
        )}
      </th>
      <td className={`${cell} tabular-nums`}>{c.student_no || "—"}</td>
      <td className={`${cell} tabular-nums`}>
        {c.phone ? link(`tel:${c.phone}`, c.phone) : "—"}
      </td>
      <td className={cell}>
        {c.email ? link(`mailto:${c.email}`, c.email) : "—"}
      </td>
      <td className={cell}>{c.department || "—"}</td>
      <td className={cell}>{c.role ? ROLE_LABELS[c.role] : "—"}</td>
      <td className={cell}>{c.position || "—"}</td>
      <td className="hidden min-w-32 px-4 py-2 text-muted md:table-cell">
        {c.memo || "—"}
      </td>
      <td className="col-start-2 row-start-1 md:px-4 md:py-2">
        <ManageMenu
          title="명단 관리"
          subtitle={c.name}
          items={[
            {
              key: "edit",
              label: "수정",
              wide: true,
              content: (
                <ActionForm action={updateContact} submitLabel="수정 저장">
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
                <ActionForm action={deleteContact} undo submitLabel="삭제">
                  <p className="text-sm">
                    {c.name} 님을 명단에서 지웁니다. 삭제 직후 뜨는 안내에서만 되돌릴 수 있습니다.
                  </p>
                  <input type="hidden" name="id" value={c.id} />
                </ActionForm>
              ),
            },
          ]}
        />
      </td>
    </tr>
  );
}
