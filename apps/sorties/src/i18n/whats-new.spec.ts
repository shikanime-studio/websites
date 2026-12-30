import { changeFaults } from "@shikanime-studio/foundation/whats-new/faults";
import { expect, it } from "vitest";
import { changes } from "./whats-new";

it("tells every change on a real day, in every language", () => {
  expect(changeFaults(changes)).toEqual([]);
});
