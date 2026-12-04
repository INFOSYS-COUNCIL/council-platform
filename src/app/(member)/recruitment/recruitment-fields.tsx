import { DateTimeRange } from "@/components/ui/date-time-picker";
import {
  SelectField,
  TextareaField,
  TextField,
  type SelectOption,
} from "@/components/ui/form-field";
import { isoToSeoulLocal } from "@/lib/dates";

// 공고 만들기·고치기 폼의 칸
export function RecruitmentFields({
  terms,
  value,
}: {
  terms: SelectOption[];
  value?: {
    id: string;
    term_id: string;
    title: string;
    description: string;
    starts_at: string;
    ends_at: string;
  };
}) {
  return (
    <div className="space-y-3">
      {value && <input type="hidden" name="id" value={value.id} />}
      <TextField
        id={`title-${value?.id ?? "new"}`}
        label="제목"
        name="title"
        required
        maxLength={100}
        defaultValue={value?.title}
        placeholder="예: 2027 학생회 국원 모집"
      />
      <SelectField
        id={`term-${value?.id ?? "new"}`}
        label="대상 기수"
        name="termId"
        required
        options={terms}
        defaultValue={value?.term_id ?? terms[0]?.value}
        hint="합격자를 이 기수의 학생회 등록 명단에 넣습니다. 다음 기수는 기수 관리에서 준비하면 고를 수 있습니다."
      />
      <div className="grid gap-3 sm:grid-cols-2">
        <DateTimeRange
          startLabel="접수 시작"
          endLabel="접수 마감"
          startName="startsAt"
          endName="endsAt"
          required
          defaultStart={isoToSeoulLocal(value?.starts_at)}
          defaultEnd={isoToSeoulLocal(value?.ends_at)}
        />
      </div>
      <TextareaField
        id={`desc-${value?.id ?? "new"}`}
        label="공고 내용"
        name="description"
        rows={6}
        maxLength={5000}
        defaultValue={value?.description}
      />
    </div>
  );
}
