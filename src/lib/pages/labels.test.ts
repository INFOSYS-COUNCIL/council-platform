import { describe, expect, it } from "vitest";
import { allFolders, canMoveFolder, isInFolder, parseTags, subfolders } from "./labels";

describe("parseTags", () => {
  it("쉼표로 나누고 빈 것·중복을 뺀다", () => {
    expect(parseTags(" 예산, 회계,,예산 ")).toEqual(["예산", "회계"]);
  });
});

describe("폴더", () => {
  it("태그의 / 앞뒤 공백과 빈 이름을 정리한다", () => {
    expect(parseTags("업무 / 축제, /업무//축제/")).toEqual(["업무/축제"]);
  });
  it("바로 아래 폴더만 돌려준다", () => {
    const paths = ["업무/축제/부스", "업무", "업무용품", "업무/회의"];
    expect(subfolders(paths, "")).toEqual(["업무", "업무용품"]);
    expect(subfolders(paths, "업무")).toEqual(["업무/축제", "업무/회의"]);
    expect(subfolders(paths, "업무/축제/부스")).toEqual([]);
  });
  it("이름이 비슷한 폴더는 안에 있는 것이 아니다", () => {
    expect(isInFolder("업무용품", "업무")).toBe(false);
    expect(isInFolder("업무/축제", "업무")).toBe(true);
  });
  it("중간 폴더까지 모두 돌려준다", () => {
    expect(allFolders(["업무/축제/부스", "업무"])).toEqual(["업무", "업무/축제", "업무/축제/부스"]);
  });
  it("지금 있는 곳과 자기 안으로는 옮길 수 없다", () => {
    expect(canMoveFolder("업무/축제", "")).toBe(true);
    expect(canMoveFolder("업무/축제", "업무")).toBe(false);
    expect(canMoveFolder("업무", "")).toBe(false);
    expect(canMoveFolder("업무", "업무/축제")).toBe(false);
    expect(canMoveFolder("업무", "업무용품")).toBe(true);
  });
});
