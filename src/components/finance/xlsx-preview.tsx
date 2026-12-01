"use client";

import { useEffect, useState } from "react";
import { fetchFinanceFile } from "@/lib/finance/files";

// .xlsx 읽기 전용 미리보기: 시트 탭 + 격자. 수식 칸은 업로드 당시 계산값을 회색으로 보여 준다(웹에서 다시 계산하지 않음).
// shortcut: 한 시트에 200행 × 26열까지만 그린다. 큰 장부가 생기면 가상 스크롤을 붙인다.
type Cell = { text: string; formula: boolean; bold: boolean };
type Sheet = { name: string; rows: Cell[][]; cols: number; truncated: boolean };
const MAX_ROWS = 200;
const MAX_COLS = 26;

export function XlsxPreview({ path }: { path: string }) {
  const [sheets, setSheets] = useState<Sheet[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [active, setActive] = useState(0);

  useEffect(() => {
    let live = true;
    (async () => {
      try {
        const [{ default: ExcelJS }, buf] = await Promise.all([
          import("exceljs"),
          fetchFinanceFile(path),
        ]);
        const wb = new ExcelJS.Workbook();
        await wb.xlsx.load(buf);
        const out: Sheet[] = wb.worksheets.map((ws) => {
          const rowCount = Math.min(ws.rowCount, MAX_ROWS);
          const cols = Math.min(Math.max(ws.columnCount, 1), MAX_COLS);
          const rows: Cell[][] = [];
          for (let r = 1; r <= rowCount; r++) {
            const row = ws.getRow(r);
            const cells: Cell[] = [];
            for (let c = 1; c <= cols; c++) {
              const cell = row.getCell(c);
              const formula = cell.type === ExcelJS.ValueType.Formula;
              const value = cell.value;
              // 빈 캐시 결과나 빈 리치 텍스트가 들어 있어도 나머지 시트를 표시한다.
              const text =
                value == null
                  ? ""
                  : typeof value === "object" && "richText" in value
                    ? value.richText.map((part) => part?.text ?? "").join("")
                    : typeof value === "object" &&
                        ("formula" in value || "sharedFormula" in value)
                      ? String(
                          typeof value.result === "object" &&
                            value.result &&
                            "error" in value.result
                            ? (value.result.error ?? "")
                            : (value.result ?? ""),
                        )
                      : typeof value === "object" && "error" in value
                        ? String(value.error ?? "")
                        : cell.text;
              cells.push({ text, formula, bold: !!cell.font?.bold });
            }
            rows.push(cells);
          }
          return {
            name: ws.name,
            rows,
            cols,
            truncated: ws.rowCount > MAX_ROWS || ws.columnCount > MAX_COLS,
          };
        });
        if (live) setSheets(out);
      } catch {
        if (live)
          setError(
            "미리보기를 표시할 수 없습니다. 파일을 내려받아 Excel에서 열어 주세요.",
          );
      }
    })();
    return () => {
      live = false;
    };
  }, [path]);

  if (error)
    return (
      <p role="alert" className="text-sm text-danger">
        {error}
      </p>
    );
  if (!sheets)
    return (
      <p role="status" className="text-sm text-muted">
        양식을 불러오는 중…
      </p>
    );
  const sheet = sheets[active];
  const colName = (i: number) => String.fromCharCode(65 + i);

  return (
    <div className="space-y-2">
      <div
        role="tablist"
        aria-label="시트"
        className="flex flex-wrap gap-1 border-b border-zinc-200 dark:border-zinc-800"
      >
        {sheets.map((s, i) => (
          <button
            key={s.name}
            type="button"
            role="tab"
            aria-selected={i === active}
            onClick={() => setActive(i)}
            className={`text-action ${`-mb-px rounded-t-lg px-3 py-2 text-sm ${i === active ? "border border-zinc-200 border-b-surface bg-surface font-semibold dark:border-zinc-800" : "text-muted"}`}`}
          >
            {s.name}
          </button>
        ))}
      </div>
      {sheet && (
        <div className="max-h-[50vh] overflow-auto rounded-md border border-zinc-200 dark:border-zinc-800">
          <table className="border-collapse text-xs tabular-nums">
            <thead>
              <tr>
                <th className="sticky top-0 left-0 z-10 bg-zinc-100 px-2 py-1 dark:bg-zinc-800" />
                {Array.from({ length: sheet.cols }, (_, i) => (
                  <th
                    key={i}
                    scope="col"
                    className="sticky top-0 min-w-20 bg-zinc-100 px-2 py-1 font-semibold text-muted dark:bg-zinc-800"
                  >
                    {colName(i)}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {sheet.rows.map((row, r) => (
                <tr key={r}>
                  <th
                    scope="row"
                    className="sticky left-0 bg-zinc-100 px-2 py-1 font-semibold text-muted dark:bg-zinc-800"
                  >
                    {r + 1}
                  </th>
                  {row.map((c, i) => (
                    <td
                      key={i}
                      title={c.formula ? "수식 칸(업로드 당시 값)" : undefined}
                      className={`max-w-56 truncate border border-zinc-200 px-2 py-1 dark:border-zinc-800 ${c.formula ? "bg-zinc-100 text-zinc-700 dark:bg-zinc-800 dark:text-zinc-300" : ""} ${c.bold ? "font-semibold" : ""}`}
                    >
                      {c.text}
                    </td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
      <p className="text-xs text-muted">
        읽기 전용 미리보기입니다. 회색 수식 셀은 파일에 저장된 계산값을 보여
        줍니다.
        {sheet?.truncated &&
          ` 앞의 ${MAX_ROWS}행 × ${MAX_COLS}열까지만 보입니다.`}
      </p>
    </div>
  );
}
