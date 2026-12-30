import type { OpenLegalPage } from "./legal-texts";
import { currentLanguage } from "@shikanime-studio/design/i18n";
import { notFound } from "@tanstack/react-router";
import { findLegalPage } from "./legal-texts";

/** The `loader` of `/legal/$page`: the page in the language of who reads it. */
export async function openLegalPage(name: string): Promise<OpenLegalPage> {
  const found = await findLegalPage(name, currentLanguage());
  if (!found) throw notFound();
  return found;
}

/** The `head` of `/legal/$page`. */
export const legalHead = (open: OpenLegalPage | undefined, app: string) => ({
  meta: open ? [{ title: `${open.text.title} - ${app}` }] : [],
});
