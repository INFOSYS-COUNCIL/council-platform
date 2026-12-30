import { describe, expect, it } from "vitest";
import {
  brandStyle,
  contrast,
  DEFAULT_BRAND_COLOR,
  normalizeBrandColor,
} from "./brand";

describe("대표 색상", () => {
  it("6자리 HEX만 받아 CSS 주입을 막는다", () => {
    expect(normalizeBrandColor(" ABCDEF ")).toBe("#abcdef");
    for (const raw of [
      "#fff",
      "red",
      "#123456;background:red",
      "",
      "#abcdef00",
    ])
      expect(normalizeBrandColor(raw)).toBeNull();
    expect(brandStyle("invalid")).toEqual(brandStyle(DEFAULT_BRAND_COLOR));
  });
  it.each([
    "#ffffff",
    "#000000",
    "#eeeeee",
    "#777777",
    "#ff0000",
    "#00ff00",
    "#0000ff",
    "#6366f1",
    "#c73b2c",
    "#ff8585",
  ])("%s의 라이트·다크 글자·버튼·호버 대비를 보장한다", (color) => {
    const vars = brandStyle(color) as Record<string, string>;
    expect(contrast(vars["--brand-light"], "#ffffff")).toBeGreaterThanOrEqual(
      4.5,
    );
    expect(contrast(vars["--brand-dark"], "#131b28")).toBeGreaterThanOrEqual(
      4.5,
    );
    expect(contrast(vars["--brand-dark"], "#010a13")).toBeGreaterThanOrEqual(
      4.5,
    );
    expect(
      contrast(vars["--brand-light-hover"], "#ffffff"),
    ).toBeGreaterThanOrEqual(4.5);
    expect(
      contrast(vars["--brand-dark-hover"], "#131b28"),
    ).toBeGreaterThanOrEqual(4.5);
    // 채우는 색은 고른 그대로, 그라데이션 양 끝까지 글자가 읽힌다
    expect(vars["--brand-main"]).toBe(color);
    const ends = vars["--brand-gradient"].match(/#[0-9a-f]{6}/g)!;
    expect(ends[0]).toBe(color);
    for (const end of ends)
      expect(contrast(end, vars["--brand-on"])).toBeGreaterThanOrEqual(4.5);
  });
});
