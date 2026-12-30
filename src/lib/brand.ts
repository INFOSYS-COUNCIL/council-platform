import type { CSSProperties } from "react";

export const DEFAULT_BRAND_COLOR = "#c73b2c";
// globals.css의 --background, --sidebar 기본값과 같다
export const DEFAULT_BACKGROUND_COLOR = "#f7f8fa";
export const DEFAULT_SIDEBAR_COLOR = "#fbfcfd";
export const HEX_COLOR = /^#[0-9a-f]{6}$/i;

export function normalizeBrandColor(value: string): string | null {
  const hex = value.trim().replace(/^#?/, "#").toLowerCase();
  return HEX_COLOR.test(hex) ? hex : null;
}

function rgb(hex: string): number[] {
  return [1, 3, 5].map((offset) => parseInt(hex.slice(offset, offset + 2), 16));
}

function mix(color: string, target: string, amount: number): string {
  const end = rgb(target);
  return `#${rgb(color)
    .map((v, i) =>
      Math.round(v + (end[i] - v) * amount)
        .toString(16)
        .padStart(2, "0"),
    )
    .join("")}`;
}

export function contrast(a: string, b: string): number {
  const luminance = (hex: string) =>
    rgb(hex)
      .map((v) => v / 255)
      .map((v) => (v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4))
      .reduce((sum, v, i) => sum + v * [0.2126, 0.7152, 0.0722][i], 0);
  const [x, y] = [luminance(a), luminance(b)];
  return (Math.max(x, y) + 0.05) / (Math.min(x, y) + 0.05);
}

function readable(color: string, background: string, target: string): string {
  for (let step = 0; step <= 100; step++) {
    const candidate = mix(color, target, step / 100);
    if (contrast(candidate, background) >= 6) return candidate;
  }
  return target;
}

// 색을 채우는 곳(버튼·그라데이션)은 고른 색 그대로 쓰고 그 위 글자를 흰색·검정 중 읽히는 쪽으로 고른다.
// 바탕 위의 강조 글자와 다크 모드는 대비가 나오게 색을 보정한다.
export function brandStyle(value: string): CSSProperties {
  const color = normalizeBrandColor(value) ?? DEFAULT_BRAND_COLOR;
  const light = readable(color, "#ffffff", "#000000");
  const on = contrast(color, "#ffffff") >= 4.5 ? "#ffffff" : "#000000";
  const dark = readable(color, "#131b28", "#ffffff");
  return {
    "--brand-main": color,
    "--brand-on": on,
    "--brand-light": light,
    "--brand-dark": dark,
    "--brand-light-hover": mix(light, "#000000", 0.15),
    "--brand-dark-hover": mix(dark, "#ffffff", 0.15),
    "--brand-soft": mix(color, "#ffffff", 0.94),
    "--brand-gradient": `linear-gradient(135deg, ${color}, ${on === "#ffffff" ? mix(color, "#131b28", 0.38) : mix(color, "#ffffff", 0.38)})`,
    ...Object.fromEntries(
      [50, 100, 200, 300, 400, 500, 600, 700, 800, 900].map((tone) => [
        `--color-coral-${tone}`,
        tone === 700
          ? light
          : tone === 800
            ? mix(light, "#000000", 0.15)
            : tone === 300
              ? mix(dark, "#ffffff", 0.15)
              : tone === 400
                ? dark
                : tone < 500
                  ? mix(color, "#ffffff", 1 - tone / 500)
                  : mix(color, "#000000", (tone - 500) / 600),
      ]),
    ),
  } as CSSProperties;
}

// 배경 위에는 진한 글자가 놓인다. 그 글자가 읽히는 밝기의 색만 배경으로 받는다
export function isReadableBackground(color: string): boolean {
  return contrast(color, "#17212f") >= 4.5;
}

// 고른 본문·메뉴 배경. 색은 그대로 쓰고 흐린 글자만 두 배경에서 읽히게 진하게 한다. 라이트 화면에만 쓴다(globals.css)
export function backgroundStyle(
  background: string | null,
  sidebar: string | null,
): CSSProperties {
  if (!background && !sidebar) return {};
  return {
    ...(background && { "--site-background": background }),
    ...(sidebar && { "--site-sidebar": sidebar }),
    "--site-muted": readable(
      readable("#58677b", background ?? DEFAULT_BACKGROUND_COLOR, "#000000"),
      sidebar ?? DEFAULT_SIDEBAR_COLOR,
      "#000000",
    ),
  } as CSSProperties;
}
