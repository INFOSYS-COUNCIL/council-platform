import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import {
  DownloadButton,
  UploadVersionForm,
} from "@/components/finance/finance-dialogs";
import { SaveToGaonDrive } from "./drive-save";
import { XlsxPreview } from "@/components/finance/xlsx-preview";
import { ActionForm } from "@/components/ui/action-form";
import { Alert } from "@/components/ui/alert";
import { Info, InfoList, Section, Skeleton } from "@/components/ui/detail";
import { SecondaryLinkButton } from "@/components/ui/link-button";
import { SelectField } from "@/components/ui/form-field";
import { ManageMenu } from "@/components/ui/manage-menu";
import { memberSelectOptions } from "@/lib/org/options";
import { assignFinanceDoc, deleteFinanceVersion, recordFinanceReview, removeFinanceItem, setFinanceReviewer } from "../../actions";
import { PageHeader } from "@/components/ui/page-header";
import { getCurrentUserId, requireMember } from "@/lib/auth/session";
import { formatDateTime, todayInSeoul } from "@/lib/dates";
import { getFinanceContext } from "@/lib/finance/context";
import {
  downloadName,
  FINANCE_STATUS_LABELS,
  financeStatus,
} from "@/lib/finance/labels";
import { createClient } from "@/lib/supabase/server";
import { changeTaskStatus } from "../../../tasks/actions";

export const metadata: Metadata = {
  title: "재무 문서",
};

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export default function FinanceDocPage(
  props: PageProps<"/finance/docs/[docId]">,
) {
  return (
    <Suspense fallback={<Skeleton />}>
      <FinanceDoc params={props.params} />
    </Suspense>
  );
}

async function FinanceDoc({ params }: { params: Promise<{ docId: string }> }) {
  const { docId } = await params;
  const membership = await requireMember(`/finance/docs/${docId}`);
  if (!UUID.test(docId)) notFound();
  const me = (await getCurrentUserId())!;
  const supabase = await createClient();
  const [{ data: doc, error }, finance] = await Promise.all([
    supabase
      .from("finance_docs")
      .select(
        "id, title, semester, base_date, sensitive, is_reference, event_category, reviewer_id, reviewed_version, review_result, first_assignee:profiles!finance_docs_first_assignee_id_fkey(display_name), task:tasks(id, status, assignee_id, manager_id), form:finance_forms(name), formVersion:finance_form_versions(version, file_path, file_name), versions:finance_doc_versions(id, version, file_path, file_name, note, review_protected, created_at, uploaded_by, uploader:profiles(display_name, email))",
      )
      .eq("id", docId)
      .maybeSingle(),
    getFinanceContext(membership),
  ]);
  if (error) return <Alert>불러오지 못했습니다. 새로고침해 주세요.</Alert>;
  // 볼 수 없는 문서(다른 국·민감 문서)는 RLS가 돌려주지 않는다
  if (!doc) notFound();

  const task = [doc.task].flat()[0] ?? null;
  const formVersion = [doc.formVersion].flat()[0] ?? null;
  const status = financeStatus(
    task?.status ?? (doc.is_reference ? null : "TODO"),
  );
  const versions = [...doc.versions].sort((a, b) => b.version - a.version);
  const latest = versions[0];
  const source = latest ?? formVersion;
  const author = doc.first_assignee?.display_name?.trim() || null;
  const today = todayInSeoul();
  const nameOf = (p: unknown) => {
    const x = [p].flat()[0] as
      | { display_name: string | null; email: string }
      | undefined;
    return x ? x.display_name?.trim() || x.email : "알 수 없음";
  };
  const ownerName = task?.assignee_id
    ? (finance.members.find((m) => m.userId === task.assignee_id)?.name ??
      "(지난 구성원)")
    : null;

  // 표시용 판정. 실제 검사는 DB(add_finance_doc_version·change_task_status)가 한다
  const isAssignee = !!task && task.assignee_id === me;
  const isManager =
    finance.role === "EXECUTIVE" ||
    finance.role === "DIRECTOR" ||
    task?.manager_id === me;
  const canManage = finance.role === "EXECUTIVE" || finance.role === "DIRECTOR";
  const canUpload = !!task && status === "DRAFT" && (isAssignee || canManage);
  const { data: removable, error: removableError } =
    canManage && versions.length > 1 && !doc.is_reference
      ? await supabase.rpc("deletable_finance_versions", { p_doc_id: doc.id })
      : { data: [], error: null };
  const removableIds = new Set<string>(removable ?? []);
  const isDirector = finance.role === "DIRECTOR";
  const reviewerName = finance.members.find((m) => m.userId === doc.reviewer_id)?.name;
  const reviewed = doc.reviewed_version === latest?.version && doc.reviewer_id !== task?.assignee_id ? doc.review_result : null;
  const hidden = task && <input type="hidden" name="task_id" value={task.id} />;

  return (
    <div className="space-y-6">
      <PageHeader
        icon="wallet"
        title={doc.title}
        description={doc.is_reference ? `참고 자료 · ${doc.semester}학기` : `업무 파일 · ${doc.base_date}`}
        actions={
          <span className="flex flex-wrap items-center gap-2">
            <span className="rounded-full bg-zinc-100 px-3 py-1 text-sm font-bold dark:bg-zinc-800">
              {FINANCE_STATUS_LABELS[status]}
            </span>
            {canManage && task && status === "DRAFT" && (
              <ManageMenu
                title="문서 관리"
                subtitle={doc.title}
                items={[
                  {
                    key: "assign",
                    label: ownerName ? "담당자 바꾸기" : "담당자 지정",
                    content: (
                      <ActionForm action={assignFinanceDoc} submitLabel="저장">
                        <input type="hidden" name="doc_id" value={doc.id} />
                        <SelectField
                          label="담당자"
                          name="assignee_id"
                          options={memberSelectOptions(finance.members.filter((m) => !doc.sensitive || m.role === "DIRECTOR"))}
                          placeholder="미배정"
                          defaultValue={task.assignee_id ?? ""}
                        />
                      </ActionForm>
                    ),
                  },
                ]}
              />
            )}
            {isAssignee && (
              <span className="rounded-full bg-danger-bg px-2 py-0.5 text-xs font-bold text-danger">
                나에게 배정된
              </span>
            )}
            {doc.sensitive && (
              <span className="rounded-full bg-zinc-100 px-2 py-0.5 text-xs font-semibold dark:bg-zinc-800">
                민감
              </span>
            )}
          </span>
        }
      />
      <p>
        <SecondaryLinkButton href="/finance">← 재무국 업무</SecondaryLinkButton>
      </p>

      {/* 검토·승인: 연결된 업무의 기존 흐름(검토 요청 → 승인/다시 하기) */}
      {task && status === "DRAFT" && isAssignee && (
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-zinc-200 bg-surface p-4 dark:border-zinc-800">
          <p className="text-sm">
            {versions.length === 0
              ? "Excel에서 작성한 파일을 먼저 올린 뒤 검토를 요청하세요."
              : "다 작성했다면 재무국장에게 검토를 요청하세요."}
          </p>
          {versions.length > 0 && (
            <ActionForm
              action={changeTaskStatus}
              submitLabel="검토 요청 보내기"
            >
              {hidden}
              <input type="hidden" name="status" value="REVIEW" />
            </ActionForm>
          )}
        </div>
      )}
      {task && status === "REVIEW" && isManager && (
        <div className="space-y-3 rounded-lg border border-coral-300 bg-coral-50 p-4 dark:border-coral-800 dark:bg-coral-900/20">
          <p className="font-semibold">검토 요청이 왔습니다</p>
          <p className="text-sm">
            최신 파일을 내려받아 확인한 뒤 승인하거나, 고칠 점이 있으면 다시
            하도록 돌려보내 주세요.
          </p>
          <div className="flex flex-wrap gap-2">
            {(!doc.reviewer_id || reviewed === "OK") ? (
            <ActionForm action={changeTaskStatus} submitLabel="승인 (완료)">
              {hidden}
              <input type="hidden" name="status" value="DONE" />
            </ActionForm>
            ) : <p className="text-sm">최신 파일의 1차 검토가 완료되면 승인할 수 있습니다.</p>}
            <ActionForm
              action={changeTaskStatus}
              submitLabel="다시 하기"
              variant="secondary"
            >
              {hidden}
              <input type="hidden" name="status" value="IN_PROGRESS" />
            </ActionForm>
          </div>
        </div>
      )}
      {task && status === "REVIEW" && !isManager && (
        <Alert tone="info">
          재무국장의 검토를 기다리는 중입니다. 검토 중에는 파일을 올릴 수
          없습니다.
        </Alert>
      )}

      {isDirector && !doc.sensitive && task && status !== "DONE" && (
        <Section title="추가 검토자">
          <ActionForm action={setFinanceReviewer} submitLabel="검토자 저장">
            <input type="hidden" name="doc_id" value={doc.id} />
            <SelectField label="1차 검토자" name="reviewer_id"
              options={memberSelectOptions(finance.members.filter((m) =>
                m.role === "MEMBER" && m.userId !== task.assignee_id
              ))}
              defaultValue={doc.reviewer_id ?? ""} placeholder="지정 안 함" />
          </ActionForm>
        </Section>
      )}
      {status === "REVIEW" && doc.reviewer_id === me && latest && (
        <Section title="1차 검토">
          <div className="flex flex-wrap gap-2">
            <ActionForm action={recordFinanceReview} submitLabel="수정 요청" variant="secondary">
              <input type="hidden" name="doc_id" value={doc.id} />
              <input type="hidden" name="version" value={latest.version} />
              <input type="hidden" name="result" value="CHANGES" />
            </ActionForm>
            <ActionForm action={recordFinanceReview} submitLabel="1차 검토 완료">
              <input type="hidden" name="doc_id" value={doc.id} />
              <input type="hidden" name="version" value={latest.version} />
              <input type="hidden" name="result" value="OK" />
            </ActionForm>
          </div>
        </Section>
      )}
      <InfoList>
        {!doc.is_reference && (
          <>
            <Info label="담당자">{ownerName ?? "미배정"}</Info>
            {author && <Info label="작성자">{author}</Info>}
            {doc.event_category && <Info label="행사">{doc.event_category}</Info>}
            {doc.reviewer_id && <Info label="1차 검토">{reviewerName ?? "지정됨"} · {reviewed === "OK" ? "완료" : reviewed === "CHANGES" ? "수정 요청" : "대기"}</Info>}
          </>
        )}
        <Info label="열람 범위">
          {doc.sensitive
            ? "회장단·재무국장"
            : "회장단·재무국 구성원"}
        </Info>
      </InfoList>

      <div className="flex flex-wrap gap-2">
        {latest ? (
          <DownloadButton
            path={latest.file_path}
            fileName={downloadName(
              doc.title,
              doc.base_date,
              author ?? (doc.is_reference ? nameOf(latest.uploader) : "미배정"),
            )}
            label={
              doc.is_reference
                ? "참고 자료 다운로드"
                : `최신 파일 다운로드 (v${latest.version})`
            }
          />
        ) : (
          formVersion && (
            <DownloadButton
              path={formVersion.file_path}
              fileName={downloadName(
                doc.title,
                doc.base_date,
                author ?? "미배정",
              )}
              label="원본 양식 다운로드"
            />
          )
        )}
      </div>

      {!doc.is_reference && !doc.sensitive && status === "DONE" && canManage && latest && (
        <SaveToGaonDrive path={latest.file_path} fileName={downloadName(doc.title, doc.base_date, author ?? "미배정")} />
      )}

      {source && (
        <Section title="파일 미리보기">
          <XlsxPreview key={source.file_path} path={source.file_path} />
        </Section>
      )}

      {canUpload && (
        <UploadVersionForm termId={membership.termId} docId={doc.id} />
      )}

      {!doc.is_reference && (
        <Section title={`버전 (${versions.length})`}>
          {removableError && (
            <Alert>삭제할 수 있는 버전을 확인하지 못했습니다.</Alert>
          )}
          {versions.length === 0 ? (
            <p className="text-sm text-muted">아직 올린 파일이 없습니다.</p>
          ) : (
            <ul className="divide-y divide-zinc-200 rounded-md border border-zinc-200 bg-surface dark:divide-zinc-800 dark:border-zinc-800 dark:bg-zinc-900">
              {versions.map((v) => (
                <li
                  key={v.id}
                  className="flex flex-wrap items-center justify-between gap-3 p-4"
                >
                  <span className="min-w-0">
                    <span className="block font-semibold">
                      v{v.version} · {v.file_name}
                      {v.id === latest?.id ? " · 최신본" : v.review_protected ? " · 검토·승인에 사용됨" : ""}
                    </span>
                    <span className="block text-sm text-muted">
                      {nameOf(v.uploader)} ·{" "}
                      {formatDateTime(v.created_at, today)}
                      {v.note && ` · ${v.note}`}
                    </span>
                  </span>
                  <div className="flex flex-wrap gap-2">
                    <DownloadButton
                      path={v.file_path}
                      fileName={downloadName(
                        doc.title,
                        doc.base_date,
                        author ?? "미배정",
                      )}
                    />
                    {removableIds.has(v.id) && (
                      <ActionForm
                        action={deleteFinanceVersion}
                        submitLabel="삭제"
                        variant="secondary"
                        confirmMessage={`v${v.version} 파일을 삭제할까요?`}
                      >
                        <input type="hidden" name="version_id" value={v.id} />
                      </ActionForm>
                    )}
                  </div>
                </li>
              ))}
            </ul>
          )}
        </Section>
      )}
      {isDirector && (
        <Section title="삭제">
          <ActionForm action={removeFinanceItem} variant="secondary" submitLabel={doc.is_reference ? "참고 자료 삭제" : "재무 업무 삭제"}
            confirmMessage={doc.is_reference ? "이 참고 자료와 파일을 삭제할까요?" : "재무 문서와 버전을 삭제하고 일반 업무 목록에서도 제거할까요?"}>
            <input type="hidden" name="id" value={doc.id} />
            <input type="hidden" name="from_detail" value="yes" />
          </ActionForm>
        </Section>
      )}
    </div>
  );
}
