import { TextareaField, TextField } from "@/components/ui/form-field";
import type { Database } from "@/lib/supabase/database.types";

type Question = Pick<
  Database["public"]["Tables"]["recruitment_questions"]["Row"],
  | "id"
  | "label"
  | "description"
  | "kind"
  | "required"
  | "max_length"
  | "options"
>;

// 구글 폼처럼 질문마다 카드 하나
export const QUESTION_CARD =
  "space-y-3 rounded-xl border border-zinc-200 bg-surface p-5 dark:border-zinc-800";

// 지원서 질문 입력칸. 이름은 q:<질문 id>(체크박스는 m:<질문 id>로 여러 값)이고 readAnswers가 다시 모은다.
// enforceRequired=false: 회장단이 대신 넣을 때는 필수 질문도 비워 둘 수 있다
export function QuestionFields({
  questions,
  answer = () => "",
  enforceRequired = true,
  idPrefix = "",
}: {
  questions: Question[];
  answer?: (questionId: string) => string;
  enforceRequired?: boolean;
  idPrefix?: string;
}) {
  return questions.map((q) =>
    q.kind === "SINGLE" || q.kind === "MULTI" ? (
      <fieldset key={q.id} className={QUESTION_CARD}>
        <legend className="sr-only">{q.label}</legend>
        <div aria-hidden="true" className="space-y-1">
          <p className="font-semibold">
            {q.label}
            {q.required && (
              <span className="ml-1 text-xs font-normal text-red-700 dark:text-red-400">
                (필수)
              </span>
            )}
            {q.kind === "MULTI" && (
              <span className="ml-1 text-xs font-normal text-muted">
                (여러 개 선택)
              </span>
            )}
          </p>
          {q.description && (
            <p className="whitespace-pre-line text-sm text-muted">
              {q.description}
            </p>
          )}
        </div>
        <div className="space-y-0.5">
          {q.options.map((o) => (
            <label
              key={o}
              className="flex min-h-10 cursor-pointer items-center gap-3 rounded-md px-2 text-sm hover:bg-zinc-100 dark:hover:bg-zinc-800"
            >
              <input
                type={q.kind === "SINGLE" ? "radio" : "checkbox"}
                // 체크박스는 같은 이름으로 여러 값을 보내고, 서버에서 줄바꿈으로 잇는다
                name={`${q.kind === "SINGLE" ? "q" : "m"}:${q.id}`}
                value={o}
                required={enforceRequired && q.kind === "SINGLE" && q.required}
                defaultChecked={answer(q.id).split("\n").includes(o)}
                className="size-4 accent-accent"
              />
              {o}
            </label>
          ))}
        </div>
      </fieldset>
    ) : (
      <div key={q.id} className={QUESTION_CARD}>
        {q.kind === "LONG" ? (
          <TextareaField
            id={`${idPrefix}q-${q.id}`}
            label={q.label}
            name={`q:${q.id}`}
            required={enforceRequired && q.required}
            maxLength={q.max_length}
            rows={6}
            hint={[q.description, `${q.max_length}자까지`]
              .filter(Boolean)
              .join("\n")}
            defaultValue={answer(q.id)}
          />
        ) : (
          <TextField
            id={`${idPrefix}q-${q.id}`}
            label={q.label}
            name={`q:${q.id}`}
            type={q.kind === "LINK" ? "url" : "text"}
            placeholder={q.kind === "LINK" ? "https://" : undefined}
            required={enforceRequired && q.required}
            maxLength={q.max_length}
            hint={q.description || undefined}
            defaultValue={answer(q.id)}
          />
        )}
      </div>
    ),
  );
}
