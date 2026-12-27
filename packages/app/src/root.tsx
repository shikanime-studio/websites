import type { Catalogs } from "@shikanime-studio/design/i18n";
import type { ReactNode } from "react";
import type { StudioSession } from "./auth/studio-session";
import type { OneTap } from "./one-tap-prompt";
import { LinkProvider } from "@astryxdesign/core/Link";
import { Theme } from "@astryxdesign/core/theme";
import { RegistryProvider } from "@effect/atom-react";
import { StudioHead, StudioThemeColor } from "@shikanime-studio/design";
import { StudioI18n, useLanguage } from "@shikanime-studio/design/i18n";
import { RouterLink } from "@shikanime-studio/design/router";
import {
  themeAttribute,
  useStudioTheme,
} from "@shikanime-studio/design/settings";
import { studioTheme } from "@shikanime-studio/design/theme";
import { HeadContent, Scripts } from "@tanstack/react-router";
import { SessionContext } from "./auth/use-session";
import { OneTapPrompt } from "./one-tap-prompt";

export interface StudioSurfaceProps {
  /** The app's words. */
  catalogs: Catalogs;
  /** Who is there, and the ways in and out. */
  session: StudioSession;
  /** Offers to sign in with one tap, over every page. */
  oneTap?: OneTap | undefined;
  children: ReactNode;
}

/** The look, the words, the links and the session of an app. */
export function StudioSurface({
  catalogs,
  session,
  oneTap,
  children,
}: StudioSurfaceProps) {
  return (
    <Theme mode={useStudioTheme()} theme={studioTheme}>
      <StudioI18n catalogs={catalogs}>
        <LinkProvider component={RouterLink}>
          <SessionContext value={session}>
            {children}
            {oneTap && <OneTapPrompt {...oneTap} />}
          </SessionContext>
        </LinkProvider>
      </StudioI18n>
    </Theme>
  );
}

/**
 * What every page of an app needs around it: `StudioSurface`, with a state of
 * its own, so that two people never share one on the server.
 */
export function StudioRoot(props: StudioSurfaceProps) {
  return (
    <RegistryProvider>
      <StudioSurface {...props} />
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
  const theme = useStudioTheme();
  return (
    <html
      data-astryx-theme="studio"
      data-theme={themeAttribute(theme)}
      lang={useLanguage()}
    >
      <head>
        {installAs === undefined ? (
          <>
            <meta
              content="width=device-width, initial-scale=1"
              name="viewport"
            />
            <StudioThemeColor theme={theme} />
          </>
        ) : (
          <StudioHead name={installAs} theme={theme} />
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
