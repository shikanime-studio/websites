import type { Language } from "@shikanime-studio/design/i18n/languages";
import type { Profile } from "./profiles";
import { defaultLanguage } from "@shikanime-studio/design/i18n/languages";
import { languageOfPath, pathIn } from "@shikanime-studio/design/i18n/paths";
import { writtenSite } from "@shikanime-studio/foundation/written-site";
import { handles, pageOf, profileOf } from "./profiles";

/** Everyone's page, in every language. */
export const links = writtenSite(
  "https://links.shikanime.studio",
  handles.map(pageOf),
);

/** Someone's page, in the language of its address. */
export interface ProfilePage {
  readonly handle: string;
  readonly profile: Profile;
  readonly language: Language;
}

/** The page at an address, with or without its last slash. */
export function pageAt(path: string): ProfilePage | undefined {
  const language = languageOfPath(path) ?? defaultLanguage;
  const handle = handles.find((each) => {
    const page = pathIn(language, pageOf(each));
    return path === page || `${path}/` === page;
  });
  const profile = handle === undefined ? undefined : profileOf(handle);
  return handle === undefined || profile === undefined
    ? undefined
    : { handle, profile, language };
}
