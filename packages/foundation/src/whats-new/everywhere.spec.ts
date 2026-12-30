import { expect, it } from "vitest";
import { everywhere } from "./everywhere";
import { changeFaults } from "./faults";

it("tells every change on a real day, in every language", () => {
  expect(changeFaults(everywhere)).toEqual([]);
});
