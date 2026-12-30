import type { ReactNode } from "react";
import { currentLanguage } from "@shikanime-studio/design/i18n";
import { StudioMeasuringPrompt } from "@shikanime-studio/design/measuring";
import { chooseTheme, themeInCookie } from "@shikanime-studio/design/settings";
import { studioHead } from "@shikanime-studio/foundation/head";
import { hiddenPages } from "@shikanime-studio/foundation/public-page";
import {
  StudioDocument,
  StudioSurface,
} from "@shikanime-studio/foundation/root";
import {
  ClientOnly,
  createRootRoute,
  Outlet,
  useRouterState,
} from "@tanstack/react-router";
import { Effect } from "effect";
import { useEffect } from "react";
import appCss from "../assets/global.css?url";
import { ShortcutsProvider } from "../components/shortcuts/ShortcutsProvider";
import { Background } from "../components/workspace/Background";
import { catalogs, wordIn } from "../i18n/messages";
import { eraseOldKeys } from "../lib/ask/old-keys";
import { session } from "../lib/auth-client";
import { ACCOUNTS_SITE, MEASURING, SITE } from "../lib/config";
import { takeOldTheme } from "../lib/settings";
import { recorder } from "../lib/troubleshooting/recorder";
import { watchServices } from "../lib/troubleshooting/watch";
import { watchPage } from "../lib/troubleshooting/watch-page";

const AppName = "Fade";

// Before the first atom starts a service.
watchServices();

export const Route = createRootRoute({
  head: () => {
    const language = currentLanguage();
    const app = {
      name: AppName,
      title: AppName,
      description: wordIn(language, "app.description"),
    };
    return studioHead({
      css: appCss,
      ...app,
      meta: hiddenPages({ ...app, site: SITE, language }),
    });
  },
  component: RootComponent,
  shellComponent: RootDocument,
});

function RootComponent() {
  // Transfert opens it, and nobody sees it.
  const isOutOfSight = useRouterState({
    select: ({ location }) => location.pathname === "/handed-over",
  });
  if (isOutOfSight) return <Outlet />;
  return (
    <ClientOnly>
      <Surface />
    </ClientOnly>
  );
}

/** Not `StudioRoot`: Fade's state is read outside of its pages too. */
function Surface() {
  useEffect(() => watchPage(recorder()), []);
  useEffect(() => Effect.runSync(eraseOldKeys), []);
  useEffect(() => {
    const old = takeOldTheme();
    if (old && !themeInCookie(document.cookie)) chooseTheme(old);
  }, []);
  return (
    <StudioSurface
      catalogs={catalogs}
      oneTap={{ accountsSite: ACCOUNTS_SITE, app: "fade" }}
      session={session}
    >
      <ShortcutsProvider>
        <Outlet />
        <Background />
      </ShortcutsProvider>
      <StudioMeasuringPrompt host={MEASURING.host} token={MEASURING.token} />
    </StudioSurface>
  );
}

function RootDocument({ children }: { children: ReactNode }) {
  return <StudioDocument installAs={AppName}>{children}</StudioDocument>;
}
