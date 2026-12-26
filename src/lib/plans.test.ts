import { expect, test } from "vitest"
import { yearlySaving, yen } from "./plans"

test("年払いで安くなる額を、月払い12か月分との差で出す", () => {
  expect(yearlySaving("pro")).toBe(8960)
  expect(yearlySaving("pro_plus")).toBe(10960)
})

test("金額を3桁ごとに区切る", () => {
  expect(yen(14800)).toBe("14,800")
})
