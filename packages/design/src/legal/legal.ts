import type { Language } from "../i18n/languages";
import { studioSite } from "../apps";
import { pathIn } from "../i18n/paths";

/** What the studio owes everyone who uses an app, in the order it is listed. */
export const legalPages = ["terms", "privacy", "notice"] as const;

export type LegalPage = (typeof legalPages)[number];

/** Where a page is on the studio's site. */
export const legalPath = (page: LegalPage, language: Language): string =>
  pathIn(language, `/legal/${page}/`);

/** The one address of a page, for every app to link to. */
export const legalAddress = (page: LegalPage, language: Language): string =>
  new URL(legalPath(page, language), studioSite.href).href;
