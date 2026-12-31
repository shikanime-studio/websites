import { catalogFaults } from "@shikanime-studio/design/i18n";
import { expect, it } from "vitest";
import { boitesWords } from "./words";

it("says the same in every language", () => {
  expect(catalogFaults(boitesWords)).toEqual([]);
});
