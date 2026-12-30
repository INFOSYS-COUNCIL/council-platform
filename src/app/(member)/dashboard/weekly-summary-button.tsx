"use client";

import { useState } from "react";
import { Alert } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Dialog } from "@/components/ui/dialog";
import { TextareaField } from "@/components/ui/form-field";
import { toast } from "@/components/ui/toaster";

// 주간 요약을 고쳐서 복사하는 창. 열 때마다 새 글로 채운다
export function WeeklySummaryButton({ summary }: { summary: string }) {
  const [open, setOpen] = useState(false);
  return (
    <>
      <Button
        variant="secondary"
        aria-haspopup="dialog"
        onClick={() => setOpen(true)}
      >
        주간 요약
      </Button>
      {open && (
        <SummaryDialog summary={summary} onClose={() => setOpen(false)} />
      )}
    </>
  );
}

function SummaryDialog({
  summary,
  onClose,
}: {
  summary: string;
  onClose: () => void;
}) {
  const [text, setText] = useState(
    () => `${summary}\n\n자세히 보기: ${location.origin}/dashboard`,
  );
  const [failed, setFailed] = useState(false);
  const copy = async () => {
    try {
      await navigator.clipboard.writeText(text);
      toast({ message: "복사했습니다. 카톡방에 붙여 넣으세요." });
      onClose();
    } catch {
      setFailed(true);
    }
  };
  return (
    <Dialog autoOpen title="주간 요약" onClose={onClose}>
      <TextareaField
        id="weekly-summary"
        name="weekly-summary"
        label="카톡에 올릴 글"
        hint="복사하기 전에 고칠 수 있습니다. 고친 글은 저장되지 않습니다."
        rows={14}
        value={text}
        onChange={(e) => setText(e.target.value)}
      />
      {failed && (
        <Alert>복사하지 못했습니다. 글을 모두 선택해 직접 복사해 주세요.</Alert>
      )}
      <Button className="w-full" onClick={copy}>
        복사
      </Button>
    </Dialog>
  );
}
