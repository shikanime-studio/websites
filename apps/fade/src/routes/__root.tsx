import type { ReactNode } from "react";
import { ToastViewport } from "@astryxdesign/core/Toast";
import { studioHead } from "@shikanime-studio/app/head";
import { StudioDocument, StudioSurface } from "@shikanime-studio/app/root";
import { chooseTheme, themeInCookie } from "@shikanime-studio/design/settings";
import { ClientOnly, createRootRoute, Outlet } from "@tanstack/react-router";
import { useEffect } from "react";
import appCss from "../assets/global.css?url";
import { Background } from "../components/Background";
import { MixpanelProvider } from "../components/MixpanelProvider";
import { useIsPhone } from "../hooks/useIsPhone";
import { catalogs } from "../i18n/messages";
import { ACCOUNTS_SITE } from "../lib/config";
import { takeOldTheme } from "../lib/settings";
import { session } from "../lib/studio";

const AppName = "Fade";

export const Route = createRootRoute({
  head: () =>
    studioHead({
      css: appCss,
      title: AppName,
      links: [{ rel: "icon", href: "/icon.svg", type: "image/svg+xml" }],
    }),
  component: RootComponent,
  shellComponent: RootDocument,
});

function RootComponent() {
  return (
    <MixpanelProvider
      token={import.meta.env.VITE_MIXPANEL_TOKEN}
      config={{
        autocapture: true,
        record_sessions_percent: 100,
        api_host: import.meta.env.VITE_MIXPANEL_API_HOST,
      }}
    >
      <ClientOnly>
        <Surface />
      </ClientOnly>
    </MixpanelProvider>
  );
}

/** At the foot of the window, unless that is where the tools are. */
function Messages() {
  const isPhone = useIsPhone();
  return (
    <ToastViewport position={isPhone ? "topEnd" : "bottomEnd"} maxVisible={4} />
  );
}

/** Not `StudioRoot`: Fade's state is read outside of its pages too. */
function Surface() {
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
      <Outlet />
      <Background />
      <Messages />
    </StudioSurface>
  );
}

function RootDocument({ children }: { children: ReactNode }) {
  return <StudioDocument installAs={AppName}>{children}</StudioDocument>;
}
