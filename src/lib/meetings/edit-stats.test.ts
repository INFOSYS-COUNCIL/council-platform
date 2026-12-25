import { expect, it } from "vitest";
import { byEditAmount } from "./edit-stats";

it("많이 고친 사람이 위로, 같거나 없으면 원래 순서", () => {
  const amounts = new Map([["B", 250], ["C", 200], ["D", 200]]);
  expect(byEditAmount(["A", "C", "B", "D", "E"], amounts)).toEqual(["B", "C", "D", "A", "E"]);
});
