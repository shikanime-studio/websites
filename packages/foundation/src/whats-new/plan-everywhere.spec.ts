import { expect, it } from "vitest";
import { planFaults } from "./faults";
import { plansEverywhere } from "./plan-everywhere";

it("tells every plan in every language", () => {
  expect(planFaults(plansEverywhere)).toEqual([]);
});
