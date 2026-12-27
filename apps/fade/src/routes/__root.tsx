import { LinkProvider } from "@astryxdesign/core/Link";
import { Theme as AstryxTheme } from "@astryxdesign/core/theme";
import { ToastViewport } from "@astryxdesign/core/Toast";
import { StudioHead } from "@shikanime-studio/design";
import { StudioI18n, useLanguage } from "@shikanime-studio/design/i18n";
import { RouterLink } from "@shikanime-studio/design/router";
import { studioTheme } from "@shikanime-studio/design/theme";
import {
  ClientOnly,
  createRootRoute,
  HeadContent,
  Outlet,
  Scripts,
} from "@tanstack/react-router";
import appCss from "../assets/global.css?url";
import { Background } from "../components/Background";
import { MixpanelProvider } from "../components/MixpanelProvider";
import { useIsPhone } from "../hooks/useIsPhone";
import { useTheme } from "../hooks/useTheme";
import { catalogs } from "../i18n/messages";

const AppName = "Fade";

export const Route = createRootRoute({
  head: () => ({
    meta: [
      {
        charSet: "utf-8",
      },
      {
        title: AppName,
      },
    ],
    links: [
      {
        rel: "stylesheet",
        href: appCss,
      },
      { rel: "icon", href: "/icon.svg", type: "image/svg+xml" },
      // In dev, StyleX serves its rules from here instead of from app.css.
      ...(import.meta.env.DEV
        ? [{ rel: "stylesheet", href: "/virtual:stylex.css" }]
        : []),
    ],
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
        <StudioI18n catalogs={catalogs}>
          <AstryxSurface />
          <Messages />
        </StudioI18n>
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

function AstryxSurface() {
  const { theme } = useTheme();

  return (
    <AstryxTheme theme={studioTheme} mode={theme ?? "system"}>
      <LinkProvider component={RouterLink}>
        <Outlet />
        <Background />
      </LinkProvider>
    </AstryxTheme>
  );
}

function RootDocument({ children }: { children: React.ReactNode }) {
  return (
    <html lang={useLanguage()} data-astryx-theme="studio">
      <head>
        <StudioHead name={AppName} />
        <HeadContent />
      </head>
      <body>
        {children}
        <Scripts />
      </body>
    </html>
  );
}
