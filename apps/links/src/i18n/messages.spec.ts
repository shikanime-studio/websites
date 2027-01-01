import { catalogFaults } from "@shikanime-studio/design/i18n";
import { expect, it } from "vitest";
import { catalogs } from "./messages";

it("says the same in every language", () => {
  expect(catalogFaults(catalogs, { ofAi: ["job"] })).toEqual([]);
});
