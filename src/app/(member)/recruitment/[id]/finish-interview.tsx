import { ActionForm } from "@/components/ui/action-form";
import { DialogButton } from "@/components/ui/dialog-button";
import { TextField } from "@/components/ui/form-field";
import { formatDateTime, isoToSeoulLocal } from "@/lib/dates";
import { publishResults } from "../actions";

// 면접 완료 = 결과 공개(시각을 정하면 그때 공개). 결과 미정인 지원자가 있으면 누를 수 없다(DB도 막는다).
// scheduledAt: 이미 면접을 끝내고 공개를 기다리는 중이면 그 시각. 공개 전까지 바꿀 수 있다
export function FinishInterviewButton({
  id,
  undecided,
  scheduledAt = null,
}: {
  id: string;
  undecided: number;
  scheduledAt?: string | null;
}) {
  const label = scheduledAt ? "공개 시각 바꾸기" : "면접 완료";
  return (
    <DialogButton
      label={label}
      title={label}
      icon={scheduledAt ? "calendar" : "check"}
      variant={scheduledAt ? "secondary" : "primary"}
    >
      {undecided > 0 && !scheduledAt ? (
        <p role="alert" className="text-sm">
          결과 미정인 지원자가 <strong>{undecided}명</strong> 있습니다. 모두
          합격·불합격을 정한 뒤 면접을 끝낼 수 있습니다.
        </p>
      ) : (
        <ActionForm
          action={publishResults}
          submitLabel={scheduledAt ? "저장" : "면접 완료"}
          confirmMessage={
            scheduledAt
              ? undefined
              : "면접을 끝낼까요? 면접 기록과 결과는 더 고칠 수 없고, 정한 시각(비우면 바로)에 지원자가 자기 결과를 봅니다."
          }
        >
          <input type="hidden" name="id" value={id} />
          <p className="text-sm">
            {scheduledAt
              ? `결과를 ${formatDateTime(scheduledAt)}에 공개합니다. 공개 전까지 시각을 바꿀 수 있습니다.`
              : "모든 지원자의 결과가 정해졌습니다. 면접을 끝내면 면접 기록은 읽기만 할 수 있습니다."}
          </p>
          <TextField
            id={`publish-at-${id}`}
            label="결과 공개 시각"
            name="publishAt"
            type="datetime-local"
            defaultValue={isoToSeoulLocal(scheduledAt)}
            hint="비워 두면 바로 공개합니다."
          />
        </ActionForm>
      )}
    </DialogButton>
  );
}
