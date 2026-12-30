import type { ReactNode } from "react";
import { StudioFrame, StudioNotFound } from "@shikanime-studio/design";
import { currentLanguage } from "@shikanime-studio/design/i18n";
import { AssistantLink } from "@shikanime-studio/foundation/assistant/link";
import { studioHead } from "@shikanime-studio/foundation/head";
import { hiddenPages } from "@shikanime-studio/foundation/public-page";
import { StudioDocument, StudioRoot } from "@shikanime-studio/foundation/root";
import { SendChanges } from "@shikanime-studio/foundation/send-changes";
import { createRootRoute, Outlet } from "@tanstack/react-router";
import appCss from "../assets/global.css?url";
import { Navbar } from "../components/navigation/Navbar";
import { TabBar } from "../components/navigation/TabBar";
import { catalogs, useWords, wordIn } from "../i18n/messages";
import { assistantLinkAtom } from "../lib/assistant/assistant-link";
import { session } from "../lib/auth-client";
import { ACCOUNTS_SITE, SITE } from "../lib/config";
import { wordsFor } from "../lib/failures";
import { filesOutbox } from "../lib/files/files-outbox";

const APP_NAME = "Boites";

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
  return (
    <StudioRoot
      catalogs={catalogs}
      oneTap={{ accountsSite: ACCOUNTS_SITE, app: "boites" }}
      session={session}
    >
      <AssistantLink link={assistantLinkAtom} />
      <SendFiles />
      <StudioFrame header={<Navbar />} tabs={<TabBar />}>
        <Outlet />
      </StudioFrame>
    </StudioRoot>
  );
}

/** What was added without a connection, on every page. */
function SendFiles() {
  const t = useWords();
  return (
    <SendChanges
      nameOf={({ name, count, problem }) => {
        const items = t("files.waitingItems", { name, count });
        return problem === null ? items : `${items}. ${wordsFor(t)(problem)}`;
      }}
      outbox={filesOutbox}
    />
  );
}

function RootDocument({ children }: { children: ReactNode }) {
  return <StudioDocument installAs={APP_NAME}>{children}</StudioDocument>;
}
