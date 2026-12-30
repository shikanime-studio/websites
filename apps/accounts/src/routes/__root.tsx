import type { ReactNode } from "react";
import { StudioFrame, StudioNotFound } from "@shikanime-studio/design";
import { currentLanguage } from "@shikanime-studio/design/i18n";
import { AssistantLink } from "@shikanime-studio/foundation/assistant/link";
import { studioHead } from "@shikanime-studio/foundation/head";
import { hiddenPages } from "@shikanime-studio/foundation/public-page";
import { StudioDocument, StudioRoot } from "@shikanime-studio/foundation/root";
import { createRootRoute, Outlet, useMatchRoute } from "@tanstack/react-router";
import appCss from "../assets/global.css?url";
import { Navbar } from "../components/navigation/Navbar";
import { TabBar } from "../components/navigation/TabBar";
import { NewsLanguage } from "../components/preferences/NewsLanguage";
import { catalogs, wordIn } from "../i18n/messages";
import { assistantLinkAtom } from "../lib/assistant/assistant-link";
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
      <NewsLanguage />
      <AssistantLink link={assistantLinkAtom} />
      <StudioFrame header={<Navbar />} tabs={<TabBar />}>
        <Outlet />
      </StudioFrame>
    </StudioRoot>
  );
}

function RootDocument({ children }: { children: ReactNode }) {
  return <StudioDocument installAs={APP_NAME}>{children}</StudioDocument>;
}
