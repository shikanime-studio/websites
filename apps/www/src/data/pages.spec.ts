import { defaultLanguage } from "@shikanime-studio/design/i18n/languages";
import { legalPages, legalPath } from "@shikanime-studio/design/legal";
import { expect, it } from "vitest";
import { pages } from "./pages";

it("has the front page and every legal page", () => {
  expect(pages).toEqual([
    "/",
    ...legalPages.map((page) => legalPath(page, defaultLanguage)),
  ]);
});
