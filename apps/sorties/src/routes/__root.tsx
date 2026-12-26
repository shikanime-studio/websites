import type { ErrorComponentProps } from "@tanstack/react-router";
import { Button } from "@astryxdesign/core/Button";
import { useTranslator } from "@astryxdesign/core/i18n";
import { LinkProvider } from "@astryxdesign/core/Link";
import { Theme as AstryxTheme } from "@astryxdesign/core/theme";
import { RegistryProvider } from "@effect/atom-react";
import { StudioKicker } from "@shikanime-studio/design";
import { RouterLink } from "@shikanime-studio/design/router";
import { studioTheme } from "@shikanime-studio/design/theme";
import {
  createRootRoute,
  HeadContent,
  Outlet,
  Scripts,
} from "@tanstack/react-router";
import appCss from "../assets/global.css?url";
import { SiteFooter } from "../components/Footer";
import { Navbar } from "../components/Navbar";
import { NotFoundView } from "../components/NotFoundView";
import { I18nProvider } from "../i18n";

export const Route = createRootRoute({
  head: () => ({
    meta: [
      { charSet: "utf-8" },
      { name: "viewport", content: "width=device-width, initial-scale=1" },
      { title: "Sorties — shoots and days out" },
      {
        name: "description",
        content:
          "Plan a photoshoot or a day out: one link, a date everyone has free, and the photos afterwards.",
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
      {
        property: "og:title",
        content: "Sorties — shoots and days out",
      },
      {
        property: "og:description",
        content:
          "One link, a date everyone has free, and the photos afterwards.",
      },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
      { name: "apple-mobile-web-app-capable", content: "yes" },
      { name: "apple-mobile-web-app-title", content: "Sorties" },
      { name: "apple-mobile-web-app-status-bar-style", content: "default" },
    ],
    links: [
      { rel: "stylesheet", href: appCss },
      { rel: "icon", href: "/icon.svg", type: "image/svg+xml" },
      { rel: "manifest", href: "/manifest.json" },
      { rel: "apple-touch-icon", href: "/icon-192.svg" },
    ],
  }),
  component: RootComponent,
  errorComponent: RootError,
  notFoundComponent: NotFoundView,
  shellComponent: RootDocument,
});

function RootError({ reset }: ErrorComponentProps) {
  return (
    <AstryxTheme mode="system" theme={studioTheme}>
      <I18nProvider>
        <RootErrorPanel reset={reset} />
      </I18nProvider>
    </AstryxTheme>
  );
}

function RootErrorPanel({ reset }: { reset: () => void }) {
  const t = useTranslator();
  return (
    <div className="studio-shell flex flex-col items-start gap-5 py-20 md:py-28">
      <StudioKicker>Error</StudioKicker>
      <h1 className="studio-title">{t("error.title")}</h1>
      <p className="text-secondary">{t("error.body")}</p>
      <div className="flex flex-wrap gap-2">
        <Button
          label={t("error.reload")}
          onClick={() => {
            window.location.reload();
          }}
          variant="primary"
        />
        <Button label={t("error.retry")} onClick={reset} variant="secondary" />
      </div>
    </div>
  );
}

function RootComponent() {
  return (
    <RegistryProvider>
      <AstryxTheme mode="system" theme={studioTheme}>
        <LinkProvider component={RouterLink}>
          <I18nProvider>
            <div className="flex min-h-dvh flex-col">
              <Navbar />
              <main className="flex grow flex-col">
                <Outlet />
              </main>
              <SiteFooter />
            </div>
          </I18nProvider>
        </LinkProvider>
      </AstryxTheme>
    </RegistryProvider>
  );
}

const SW_REGISTER = `if("serviceWorker" in navigator){addEventListener("load",()=>{navigator.serviceWorker.register("/sw.js").catch(()=>{})})}`;

function RootDocument({ children }: { children: React.ReactNode }) {
  return (
    <html data-astryx-theme="studio" lang="en">
      <head>
        <HeadContent />
      </head>
      <body>
        {children}
        <Scripts />
        <script dangerouslySetInnerHTML={{ __html: SW_REGISTER }} />
      </body>
    </html>
  );
}
