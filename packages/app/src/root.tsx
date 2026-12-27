import type { Catalogs } from "@shikanime-studio/design/i18n";
import type { ReactNode } from "react";
import { LinkProvider } from "@astryxdesign/core/Link";
import { Theme } from "@astryxdesign/core/theme";
import { RegistryProvider } from "@effect/atom-react";
import { StudioHead, StudioThemeColor } from "@shikanime-studio/design";
import { StudioI18n, useLanguage } from "@shikanime-studio/design/i18n";
import { RouterLink } from "@shikanime-studio/design/router";
import { studioTheme } from "@shikanime-studio/design/theme";
import { HeadContent, Scripts } from "@tanstack/react-router";

/** What every page of an app needs around it: state, look, words and links. */
export function StudioRoot({
  catalogs,
  children,
}: {
  catalogs: Catalogs;
  children: ReactNode;
}) {
  return (
    <RegistryProvider>
      <Theme mode="system" theme={studioTheme}>
        <StudioI18n catalogs={catalogs}>
          <LinkProvider component={RouterLink}>{children}</LinkProvider>
        </StudioI18n>
      </Theme>
    </RegistryProvider>
  );
}

/** The document of an app, for the `shellComponent` of its root route. */
export function StudioDocument({
  installAs,
  scripts,
  children,
}: {
  /** The name on the home screen of a phone. See `StudioHead`. */
  installAs?: string;
  scripts?: ReactNode;
  children: ReactNode;
}) {
  return (
    <html data-astryx-theme="studio" lang={useLanguage()}>
      <head>
        {installAs === undefined ? (
          <>
            <meta
              content="width=device-width, initial-scale=1"
              name="viewport"
            />
            <StudioThemeColor />
          </>
        ) : (
          <StudioHead name={installAs} />
        )}
        <HeadContent />
      </head>
      <body>
        {children}
        <Scripts />
        {scripts}
      </body>
    </html>
  );
}
