import type { ReactNode } from "react";
import { StudioFrame } from "@shikanime-studio/design";
import { currentLanguage } from "@shikanime-studio/design/i18n";
import { AssistantLink } from "@shikanime-studio/foundation/assistant/link";
import { studioHead } from "@shikanime-studio/foundation/head";
import { hiddenPages } from "@shikanime-studio/foundation/public-page";
import { StudioDocument, StudioRoot } from "@shikanime-studio/foundation/root";
import { createRootRoute, Outlet } from "@tanstack/react-router";
import appCss from "../assets/global.css?url";
import { Navbar } from "../components/navigation/Navbar";
import { TabBar } from "../components/navigation/TabBar";
import { NotFound } from "../components/pages/NotFound";
import { catalogs, wordIn } from "../i18n/messages";
import { assistantLinkAtom } from "../lib/assistant/assistant-link";
import { session } from "../lib/auth-client";
import { ACCOUNTS_SITE, SITE } from "../lib/config";

const APP_NAME = "Reiya";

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
  notFoundComponent: NotFound,
  shellComponent: RootDocument,
});

function RootComponent() {
  return (
    <StudioRoot
      catalogs={catalogs}
      oneTap={{ accountsSite: ACCOUNTS_SITE, app: "reiya" }}
      session={session}
    >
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
