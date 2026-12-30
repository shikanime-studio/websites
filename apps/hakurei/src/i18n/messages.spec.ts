import { catalogFaults } from "@shikanime-studio/design/i18n/faults";
import { expect, it } from "vitest";
import { messages } from "./messages";

it("says the same in every language", () => {
  expect(catalogFaults(messages)).toEqual([]);
});
