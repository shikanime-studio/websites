import { planFaults } from "@shikanime-studio/foundation/whats-new/faults";
import { expect, it } from "vitest";
import { plans } from "./roadmap";

it("tells every plan in every language", () => {
  expect(planFaults(plans)).toEqual([]);
});
