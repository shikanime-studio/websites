import { useMediaQuery } from "@astryxdesign/core/hooks";
import { LinkProvider } from "@astryxdesign/core/Link";
import { Theme as AstryxTheme } from "@astryxdesign/core/theme";
import { ToastViewport } from "@astryxdesign/core/Toast";
import { RegistryProvider } from "@effect/atom-react";
import { StudioFrame, StudioHead } from "@shikanime-studio/design";
import { currentLanguage, StudioI18n, useLanguage } from "@shikanime-studio/design/i18n";
import { RouterLink } from "@shikanime-studio/design/router";
import { studioTheme } from "@shikanime-studio/design/theme";
import {
  createRootRoute,
  HeadContent,
  Outlet,
  Scripts,
} from "@tanstack/react-router";
import appCss from "../assets/global.css?url";
import { Footer } from "../components/Footer";
import { Navbar } from "../components/Navbar";
import { NotFound } from "../components/NotFound";
import { TabBar } from "../components/TabBar";
import { catalogs, wordIn } from "../i18n/messages";

const APP_NAME = "Reiya";

export const Route = createRootRoute({
  head: () => ({
    meta: [
      {
        charSet: "utf-8",
      },
      {
        title: APP_NAME,
      },
      {
        name: "description",
        content: wordIn(currentLanguage(), "app.description"),
      },
    ],
    links: [
      {
        rel: "stylesheet",
        href: appCss,
      },
      // In dev, StyleX serves its rules from here instead of from app.css.
      ...(import.meta.env.DEV
        ? [{ rel: "stylesheet", href: "/virtual:stylex.css" }]
        : []),
      { rel: "icon", href: "/favicon.ico" },
    ],
  }),
  component: RootComponent,
  notFoundComponent: NotFound,
  shellComponent: RootDocument,
});

function RootComponent() {
  const isPhone = useMediaQuery("(max-width: 767.98px)");
  return (
    <RegistryProvider>
      <AstryxTheme theme={studioTheme} mode="system">
        <StudioI18n catalogs={catalogs}>
          <LinkProvider component={RouterLink}>
            {/* On a phone the tabs are at the foot, so messages come from above. */}
            <ToastViewport
              maxVisible={4}
              position={isPhone ? "topEnd" : "bottomEnd"}
            />
            <RootLayout />
          </LinkProvider>
        </StudioI18n>
      </AstryxTheme>
    </RegistryProvider>
  );
}

function RootDocument({ children }: { children: React.ReactNode }) {
  return (
    <html data-astryx-theme="studio" lang={useLanguage()}>
      <head>
        <StudioHead name="Reiya" />
        <HeadContent />
      </head>
      <body>
        {children}
        <Scripts />
      </body>
    </html>
  );
}

function RootLayout() {
  return (
    <StudioFrame footer={<Footer />} header={<Navbar />} tabs={<TabBar />}>
      <Outlet />
    </StudioFrame>
  );
}
