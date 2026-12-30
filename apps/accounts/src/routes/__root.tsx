import type { ReactNode } from "react";
import { studioHead } from "@shikanime-studio/app/head";
import { hiddenPages } from "@shikanime-studio/app/public-page";
import { StudioDocument, StudioRoot } from "@shikanime-studio/app/root";
import { StudioNotFound } from "@shikanime-studio/design";
import { currentLanguage } from "@shikanime-studio/design/i18n";
import { createRootRoute, Outlet, useMatchRoute } from "@tanstack/react-router";
import appCss from "../assets/global.css?url";
import { Navbar } from "../components/navigation/Navbar";
import { TabBar } from "../components/navigation/TabBar";
import { catalogs, wordIn } from "../i18n/messages";
import { session } from "../lib/auth-client";
import { SITE } from "../lib/config";

const APP_NAME = "Accounts";

export const Route = createRootRoute({
  head: () => {
    const language = currentLanguage();
    const app = {
      name: APP_NAME,
      title: APP_NAME,
      description: wordIn(language, "app.description"),
    };
    return studioHead({
      css: appCss,
      ...app,
      meta: hiddenPages({ ...app, site: SITE, language }),
    });
  },
  component: RootComponent,
  notFoundComponent: () => <StudioNotFound />,
  shellComponent: RootDocument,
});

function RootComponent() {
  // The prompt is a part of another app's page, so it stands alone.
  const isPrompt = Boolean(useMatchRoute()({ to: "/one-tap" }));
  if (isPrompt) {
    return (
      <StudioRoot catalogs={catalogs} session={session}>
        <Outlet />
      </StudioRoot>
    );
  }
  return (
    <StudioRoot catalogs={catalogs} session={session}>
      <div className="studio-frame">
        <Navbar />
        <main className="grow">
          <Outlet />
        </main>
        <TabBar />
      </div>
    </StudioRoot>
  );
}

function RootDocument({ children }: { children: ReactNode }) {
  return <StudioDocument installAs={APP_NAME}>{children}</StudioDocument>;
}
