import type { ErrorComponentProps } from "@tanstack/react-router";
import type { ReactNode } from "react";
import { Button } from "@astryxdesign/core/Button";
import { studioHead } from "@shikanime-studio/app/head";
import { StudioDocument, StudioRoot } from "@shikanime-studio/app/root";
import { StudioKicker } from "@shikanime-studio/design";
import { currentLanguage } from "@shikanime-studio/design/i18n";
import { createRootRoute, Outlet } from "@tanstack/react-router";
import appCss from "../assets/global.css?url";
import { SiteFooter } from "../components/Footer";
import { Navbar } from "../components/Navbar";
import { NotFoundView } from "../components/NotFoundView";
import { catalogs, useWords, wordIn } from "../i18n/messages";
import { session } from "../lib/auth-client";

export const Route = createRootRoute({
  head: () => {
    const language = currentLanguage();
    const title = wordIn(language, "app.title");
    const description = wordIn(language, "app.description");
    return studioHead({
      css: appCss,
      title,
      description,
      meta: [
        { property: "og:title", content: title },
        { property: "og:description", content: description },
        { property: "og:type", content: "website" },
        { name: "twitter:card", content: "summary" },
        { name: "apple-mobile-web-app-capable", content: "yes" },
        { name: "apple-mobile-web-app-title", content: "Sorties" },
        { name: "apple-mobile-web-app-status-bar-style", content: "default" },
      ],
      links: [
        { rel: "icon", href: "/icon.svg", type: "image/svg+xml" },
        { rel: "manifest", href: "/manifest.json" },
        { rel: "apple-touch-icon", href: "/icon-192.svg" },
      ],
    });
  },
  component: RootComponent,
  errorComponent: RootError,
  notFoundComponent: NotFoundView,
  shellComponent: RootDocument,
});

function RootError({ reset }: ErrorComponentProps) {
  return (
    <StudioRoot catalogs={catalogs} session={session}>
      <RootErrorPanel reset={reset} />
    </StudioRoot>
  );
}

function RootErrorPanel({ reset }: { reset: () => void }) {
  const t = useWords();
  return (
    <div className="studio-shell flex flex-col items-start gap-5 py-20 md:py-28">
      <StudioKicker>{t("error.kicker")}</StudioKicker>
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
    <StudioRoot catalogs={catalogs} session={session}>
      <div className="flex min-h-dvh flex-col">
        <Navbar />
        <main className="flex grow flex-col">
          <Outlet />
        </main>
        <SiteFooter />
      </div>
    </StudioRoot>
  );
}

const SW_REGISTER = `if("serviceWorker" in navigator){addEventListener("load",()=>{navigator.serviceWorker.register("/sw.js").catch(()=>{})})}`;

function RootDocument({ children }: { children: ReactNode }) {
  return (
    <StudioDocument
      scripts={<script dangerouslySetInnerHTML={{ __html: SW_REGISTER }} />}
    >
      {children}
    </StudioDocument>
  );
}
