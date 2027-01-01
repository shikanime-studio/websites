import type { Catalogs } from "@shikanime-studio/design/i18n";
import type { ReactNode } from "react";
import type { StudioSession } from "./auth/studio-session";
import type { OneTap } from "./components/auth/OneTapPrompt";
import { LinkProvider } from "@astryxdesign/core/Link";
import { Theme } from "@astryxdesign/core/theme";
import { ToastViewport } from "@astryxdesign/core/Toast";
import { RegistryProvider } from "@effect/atom-react";
import {
  StudioHead,
  StudioThemeColor,
  useIsNarrow,
} from "@shikanime-studio/design";
import { StudioI18n, useLanguage } from "@shikanime-studio/design/i18n";
import { RouterLink } from "@shikanime-studio/design/router";
import {
  themeAttribute,
  useStudioTheme,
} from "@shikanime-studio/design/settings";
import { studioTheme } from "@shikanime-studio/design/theme";
import { StudioDevtools } from "@shikanime-studio/devtools";
import { registerWorker } from "@shikanime-studio/offline/register";
import { ClientOnly, HeadContent, Scripts } from "@tanstack/react-router";
import { useEffect } from "react";
import { SessionContext } from "./auth/use-session";
import { OneTapPrompt } from "./components/auth/OneTapPrompt";
import { ConnectionNews } from "./components/page/ConnectionNews";
import { isShell } from "./shell";
// Listens from the start, as a browser offers to install the app only once.
import "./install/offers";

export interface StudioSurfaceProps {
  /** The app's words. */
  catalogs: Catalogs;
  /** Who is there, and the ways in and out. */
  session: StudioSession;
  /** Offers to sign in with one tap, over every page. */
  oneTap?: OneTap | undefined;
  children: ReactNode;
}

/** Below the header of a phone, `--studio-header-height`, which stays in reach. */
const ON_A_PHONE = { position: "topEnd", inset: { top: 48 } } as const;

/**
 * What `useToast` says, over the page. On a phone the tabs are at the foot, so
 * it comes from above. Only the parts inside it find this place.
 */
function Messages({ children }: { children: ReactNode }) {
  const isPhone = useIsNarrow();
  return (
    <ToastViewport maxVisible={4} {...(isPhone && ON_A_PHONE)}>
      {children}
    </ToastViewport>
  );
}

/** The look, the words, the links, the messages and the session of an app. */
export function StudioSurface({
  catalogs,
  session,
  oneTap,
  children,
}: StudioSurfaceProps) {
  useEffect(registerWorker, []);
  return (
    <Theme mode={useStudioTheme()} theme={studioTheme}>
      <StudioI18n catalogs={catalogs}>
        <LinkProvider component={RouterLink}>
          <SessionContext value={session}>
            <Messages>
              {isShell() ? <ClientOnly>{children}</ClientOnly> : children}
              <ConnectionNews />
              {oneTap && <OneTapPrompt {...oneTap} />}
              <StudioDevtools />
            </Messages>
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
      data-shell={isShell() ? "" : undefined}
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
