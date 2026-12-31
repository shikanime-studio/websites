import type { Language } from "@shikanime-studio/design/i18n/languages";
import type { ReactNode } from "react";
import { InternationalizationProvider } from "@astryxdesign/core/i18n";
import { LinkProvider } from "@astryxdesign/core/Link";
import { Theme } from "@astryxdesign/core/theme";
import { RouterLink } from "@shikanime-studio/design/router";
import { useStudioTheme } from "@shikanime-studio/design/settings";
import { studioTheme } from "@shikanime-studio/design/theme";
import { registerWorker } from "@shikanime-studio/offline/register";
import { useEffect } from "react";

/**
 * What every page needs around it in an app whose pages were written when it
 * was built. Nobody signs in there, so it leaves out what `StudioRoot` has for
 * them.
 */
export function StudioWrittenRoot({
  language,
  children,
}: {
  /** The language of the page. */
  language: Language;
  children: ReactNode;
}) {
  useEffect(registerWorker, []);
  return (
    <Theme mode={useStudioTheme()} theme={studioTheme}>
      <InternationalizationProvider locale={language}>
        <LinkProvider component={RouterLink}>{children}</LinkProvider>
      </InternationalizationProvider>
    </Theme>
  );
}
