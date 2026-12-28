import { expect, it } from "vitest";
import { studioSite } from "../apps";
import { languages } from "../i18n/languages";
import { languageOfPath } from "../i18n/paths";
import { legalAddress, legalPages } from "./legal";

const everyPage = languages.flatMap(({ code }) =>
  legalPages.map((page) => ({ code, page })),
);

it("has an address of its own for each page in each language", () => {
  const all = everyPage.map(({ code, page }) => legalAddress(page, code));
  expect(new Set(all).size).toBe(all.length);
});

it("is on the studio's site, in the language that was asked for", () => {
  for (const { code, page } of everyPage) {
    const { origin, pathname } = new URL(legalAddress(page, code));
    expect(origin).toBe(studioSite.href);
    expect(languageOfPath(pathname) ?? "en").toBe(code);
    // Without its last slash, the site would lead there with a detour.
    expect(pathname).toMatch(new RegExp(`/legal/${page}/$`));
  }
});
