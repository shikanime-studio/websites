import { ScriptOnce } from "@tanstack/react-router";
import { defaultLanguage, languages } from "../../i18n/languages";
import { pathIn } from "../../i18n/paths";
import { StudioHead } from "./StudioHead";

const codes = languages.map(({ code }) => code);

/** So that the theme chosen in any app does not flash. */
const takeUpTheme = `{
  const theme = /(?:^|;\\s*)studio-theme=(light|dark)(?:;|$)/.exec(document.cookie)?.[1];
  if (theme) document.documentElement.dataset.theme = theme;
}`;

/**
 * From the address that says no language to the one chosen in any app, or else
 * the first one that the browser asks for.
 */
const takeUpLanguage = `{
  const codes = ${JSON.stringify(codes)};
  const chosen = /(?:^|;\\s*)studio-language=([a-z]+)/.exec(document.cookie)?.[1];
  const asked = navigator.languages.map((tag) => tag.toLowerCase().split("-")[0]);
  const language = [chosen, ...asked].find((code) => codes.includes(code));
  if (document.documentElement.lang === "${defaultLanguage}" && language && language !== "${defaultLanguage}")
    location.replace("/" + language + location.pathname + location.search + location.hash);
}`;

/**
 * The head of a page that was written when the app was built. The server knows
 * nothing of who asks for it, so the browser takes up their theme and language,
 * before the first paint. The document needs `suppressHydrationWarning`.
 */
export function StudioWrittenHead({
  name,
  site,
  page,
}: {
  /** The name on the home screen of a phone. See `StudioHead`. */
  name: string;
  /** Where the app lives, for the addresses in the other languages. */
  site: string;
  /** The address of the page, if it is there in every language. */
  page?: string | undefined;
}) {
  const at = (code: (typeof codes)[number], path: string) =>
    new URL(pathIn(code, path), site).href;
  return (
    <>
      <StudioHead name={name} />
      <ScriptOnce>{takeUpTheme}</ScriptOnce>
      {page === undefined ? null : (
        <>
          <link
            href={at(defaultLanguage, page)}
            hrefLang="x-default"
            rel="alternate"
          />
          {codes.map((code) => (
            <link
              href={at(code, page)}
              hrefLang={code}
              key={code}
              rel="alternate"
            />
          ))}
          <ScriptOnce>{takeUpLanguage}</ScriptOnce>
        </>
      )}
    </>
  );
}
