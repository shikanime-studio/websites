import { catalogFaults } from "@shikanime-studio/design/i18n";
import { tools } from "@shikanime-studio/mcp/reiya";
import { expect, it } from "vitest";
import { catalogs } from "./messages";

it("says the same in every language", () => {
  expect(catalogFaults(catalogs, { ofAi: ["filter.ai"] })).toEqual([]);
});

it("has a name for each tool of an assistant", () => {
  const named = Object.entries(tools).map(([id, { title }]) => [
    `assistant.tool.${id}`,
    title,
  ]);
  expect(catalogs.en).toMatchObject(Object.fromEntries(named));
});
