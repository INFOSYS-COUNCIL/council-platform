"use client";

import { useState } from "react";
import { brandStyle, DEFAULT_BRAND_COLOR } from "@/lib/brand";
import { ActionForm } from "@/components/ui/action-form";
import { ColorField } from "@/components/ui/color-field";
import { Button } from "@/components/ui/button";
import { saveBrandColor } from "./actions";

export function BrandForm({ initialColor }: { initialColor: string }) {
  const [color, setColor] = useState(initialColor);
  return (
    <div className="space-y-6">
      <p className="text-sm text-muted">
        대표 색상 하나로 버튼, 메뉴와 그라데이션을 함께 바꿉니다.
      </p>
      <ActionForm
        action={saveBrandColor}
        submitLabel="사이트 색상 저장"
        pendingLabel="저장 중…"
      >
        <input type="hidden" name="brand_color" value={color} />
        <div className="flex flex-wrap items-end gap-2">
          <div className="max-w-xs flex-1">
            <ColorField label="대표 색상" value={color} onChange={setColor} />
          </div>
          <Button
            variant="secondary"
            onClick={() => setColor(DEFAULT_BRAND_COLOR)}
          >
            기본 색상
          </Button>
        </div>
        <div
          style={brandStyle(color)}
          className="brand-preview overflow-hidden rounded-xl border border-zinc-200 dark:border-zinc-800"
          aria-label="사이트 색상 미리보기"
        >
          <div className="brand-gradient px-4 py-6">
            <p className="text-xs font-medium opacity-90">미리보기</p>
            <p className="mt-2 text-xl font-semibold">
              우리 학생회의 새로운 색
            </p>
          </div>
          <div className="space-y-4 bg-surface p-4">
            <div className="flex flex-wrap items-center gap-2">
              <span className="rounded-md bg-accent-soft px-4 py-2 text-sm font-semibold text-accent">
                선택된 메뉴
              </span>
              <span className="text-sm text-muted">일반 메뉴</span>
              <span className="rounded-full bg-accent-soft px-2 py-2 text-xs font-medium text-accent">
                강조 배지
              </span>
            </div>
            <Button>주요 버튼</Button>
            <p className="text-xs text-muted">
              버튼과 그라데이션은 고른 색 그대로 나오고, 그 위 글자만 읽기 쉽게
              흰색이나 검정으로 바뀝니다. 다크 모드에서는 색을 조금 밝게 조정할
              수 있습니다.
            </p>
          </div>
        </div>
      </ActionForm>
    </div>
  );
}
