import { ActionForm } from "@/components/ui/action-form";
import { DialogButton } from "@/components/ui/dialog-button";
import { publishResults } from "../actions";

// 면접 완료 = 결과 공개. 결과 미정인 지원자가 있으면 누를 수 없다(DB도 막는다)
export function FinishInterviewButton({
  id,
  undecided,
}: {
  id: string;
  undecided: number;
}) {
  return (
    <DialogButton
      label="면접 완료"
      title="면접 완료"
      icon="check"
      variant="primary"
    >
      {undecided > 0 ? (
        <p role="alert" className="text-sm">
          결과 미정인 지원자가 <strong>{undecided}명</strong> 있습니다. 모두
          합격·불합격을 정한 뒤 면접을 끝낼 수 있습니다.
        </p>
      ) : (
        <ActionForm
          action={publishResults}
          submitLabel="면접 완료"
          confirmMessage="면접을 끝내고 결과를 공개할까요? 지원자가 바로 자기 결과를 보고, 면접 기록과 결과는 더 고칠 수 없습니다."
        >
          <input type="hidden" name="id" value={id} />
          <p className="text-sm">
            모든 지원자의 결과가 정해졌습니다. 면접을 끝내면 결과가 공개되고,
            면접 기록은 읽기만 할 수 있습니다.
          </p>
        </ActionForm>
      )}
    </DialogButton>
  );
}
