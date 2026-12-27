import { LinkProvider } from "@astryxdesign/core/Link";
import { Theme as AstryxTheme } from "@astryxdesign/core/theme";
import { ToastViewport } from "@astryxdesign/core/Toast";
import { RegistryProvider } from "@effect/atom-react";
import { StudioFooter } from "@shikanime-studio/design";
import {
  currentLanguage,
  StudioI18n,
  useLanguage,
} from "@shikanime-studio/design/i18n";
import { RouterLink } from "@shikanime-studio/design/router";
import { studioTheme } from "@shikanime-studio/design/theme";
import {
  createRootRoute,
  HeadContent,
  Outlet,
  Scripts,
} from "@tanstack/react-router";
import appCss from "../assets/global.css?url";
import { Navbar } from "../components/Navbar";
import { NotFound } from "../components/NotFound";
import { catalogs, wordIn } from "../i18n/messages";

const APP_NAME = "Accounts";

export const Route = createRootRoute({
  head: () => ({
    meta: [
      {
        charSet: "utf-8",
      },
      {
        name: "viewport",
        content: "width=device-width, initial-scale=1",
      },
      {
        title: APP_NAME,
      },
      {
        name: "description",
        content: wordIn(currentLanguage(), "app.description"),
      },
      {
        name: "theme-color",
        content: "#f2f1ec",
        media: "(prefers-color-scheme: light)",
      },
      {
        name: "theme-color",
        content: "#141413",
        media: "(prefers-color-scheme: dark)",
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
      {
        rel: "icon",
        type: "image/svg+xml",
        href: "/favicon.svg",
      },
    ],
  }),
  component: RootComponent,
  notFoundComponent: NotFound,
  shellComponent: RootDocument,
});

function RootComponent() {
  return (
    <RegistryProvider>
      <AstryxTheme theme={studioTheme} mode="system">
        <StudioI18n catalogs={catalogs}>
        <LinkProvider component={RouterLink}>
          <ToastViewport position="bottomEnd" maxVisible={4} />
          <div className="flex min-h-screen flex-col">
            <Navbar />
            <main className="grow">
              <Outlet />
            </main>
            <StudioFooter current="Accounts" />
          </div>
        </LinkProvider>
        </StudioI18n>
      </AstryxTheme>
    </RegistryProvider>
  );
}

function RootDocument({ children }: { children: React.ReactNode }) {
  return (
    <html lang={useLanguage()} data-astryx-theme="studio">
      <head>
        <HeadContent />
      </head>
      <body>
        {children}
        <Scripts />
      </body>
    </html>
  );
}
