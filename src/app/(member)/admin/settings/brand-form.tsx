"use client";

import { useState } from "react";
import {
  brandStyle,
  DEFAULT_BACKGROUND_COLOR,
  DEFAULT_BRAND_COLOR,
  DEFAULT_SIDEBAR_COLOR,
  isReadableBackground,
} from "@/lib/brand";
import { ActionForm } from "@/components/ui/action-form";
import { ColorField } from "@/components/ui/color-field";
import { Button } from "@/components/ui/button";
import { saveBrandColor } from "./actions";

export function BrandForm({
  initialColor,
  initialBackground,
  initialSidebar,
}: {
  initialColor: string;
  initialBackground: string | null;
  initialSidebar: string | null;
}) {
  // null이면 기본 배경
  const [background, setBackground] = useState(initialBackground);
  const [sidebar, setSidebar] = useState(initialSidebar);
  const [color, setColor] = useState(initialColor);
  return (
    <div className="space-y-6">
      <p className="text-sm text-muted">
        대표 색상은 버튼과 그라데이션에, 배경색은 학생회 화면의 메뉴와 본문에
        쓰입니다.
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
        <input type="hidden" name="sidebar_color" value={sidebar ?? ""} />
        <input type="hidden" name="background_color" value={background ?? ""} />
        <div className="flex flex-wrap items-end gap-2">
          <div className="min-w-40 flex-1">
            <ColorField
              label="메뉴 배경"
              value={sidebar ?? DEFAULT_SIDEBAR_COLOR}
              onChange={setSidebar}
            />
          </div>
          <div className="min-w-40 flex-1">
            <ColorField
              label="본문 배경"
              value={background ?? DEFAULT_BACKGROUND_COLOR}
              onChange={setBackground}
            />
          </div>
          <Button
            variant="secondary"
            onClick={() => {
              setSidebar(null);
              setBackground(null);
            }}
          >
            기본 배경
          </Button>
        </div>
        {[sidebar, background].some((c) => c && !isReadableBackground(c)) && (
          <p role="alert" className="text-sm text-danger">
            배경색이 어두워 글자가 잘 보이지 않습니다. 더 밝은 색을 골라 주세요.
          </p>
        )}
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
          <div
            style={{ color: "#17212f" }}
            className="flex text-sm font-medium"
          >
            <span
              className="w-1/3 p-4"
              style={{ background: sidebar ?? DEFAULT_SIDEBAR_COLOR }}
            >
              메뉴
            </span>
            <span
              className="flex-1 p-4"
              style={{ background: background ?? DEFAULT_BACKGROUND_COLOR }}
            >
              본문
            </span>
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
              수 있고, 배경색은 다크 모드와 메이플·협곡 테마에 적용되지 않습니다.
            </p>
          </div>
        </div>
      </ActionForm>
    </div>
  );
}
