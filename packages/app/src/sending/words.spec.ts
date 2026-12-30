import { catalogFaults } from "@shikanime-studio/design/i18n";
import { expect, it } from "vitest";
import { sendingWords } from "./words";

it("says the same in every language", () => {
  expect(catalogFaults(sendingWords)).toEqual([]);
});
