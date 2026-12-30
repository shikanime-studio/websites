import type { ReactNode } from "react";
import { StudioFrame, StudioNotFound } from "@shikanime-studio/design";
import { currentLanguage, useLanguage } from "@shikanime-studio/design/i18n";
import { AssistantLink } from "@shikanime-studio/foundation/assistant/link";
import { studioHead } from "@shikanime-studio/foundation/head";
import { hiddenPages } from "@shikanime-studio/foundation/public-page";
import { StudioDocument, StudioRoot } from "@shikanime-studio/foundation/root";
import { SendChanges } from "@shikanime-studio/foundation/send-changes";
import {
  createRootRoute,
  Outlet,
  useRouterState,
} from "@tanstack/react-router";
import appCss from "../assets/global.css?url";
import { Navbar } from "../components/navigation/Navbar";
import { TabBar } from "../components/navigation/TabBar";
import { catalogs, useWords, wordIn } from "../i18n/messages";
import { assistantLinkAtom } from "../lib/assistant/assistant-link";
import { session } from "../lib/auth-client";
import { ACCOUNTS_SITE, SITE } from "../lib/config";
import { usageAtom } from "../lib/drive/drive-atoms";
import { messageOf } from "../lib/drive/drive-message";
import { driveOutbox } from "../lib/drive/drive-outbox";
import { outbox } from "../lib/waiting/outbox";

const APP_NAME = "Transfert";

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
  // Not over files that someone received: they are there to download, which
  // takes no account.
  const isReceiving = useRouterState({
    select: ({ location }) => location.pathname.startsWith("/t/"),
  });
  // Another app opens it, and nobody sees it.
  const isOutOfSight = useRouterState({
    select: ({ location }) => location.pathname === "/handover",
  });
  if (isOutOfSight) return <Outlet />;
  return (
    <StudioRoot
      catalogs={catalogs}
      oneTap={
        isReceiving
          ? undefined
          : {
              accountsSite: ACCOUNTS_SITE,
              app: "transfert",
              onSignedIn: (registry) => {
                registry.refresh(usageAtom);
              },
            }
      }
      session={session}
    >
      <SendWaiting />
      <SendToDrives />
      <AssistantLink link={assistantLinkAtom} />
      <StudioFrame header={<Navbar />} tabs={<TabBar />}>
        <Outlet />
      </StudioFrame>
    </StudioRoot>
  );
}

function SendWaiting() {
  const t = useWords();
  return (
    <SendChanges
      nameOf={({ files }) =>
        t("waiting.files", {
          name: files[0]?.filename ?? "",
          count: files.length,
        })
      }
      outbox={outbox}
    />
  );
}

/** What was added to a drive without a connection, on every page. */
function SendToDrives() {
  const t = useWords();
  const language = useLanguage();
  return (
    <SendChanges
      nameOf={({ name, count, problem }) => {
        const items = t("drive.waitingItems", { name, count });
        return problem === null
          ? items
          : `${items}. ${t(...messageOf(problem, language))}`;
      }}
      outbox={driveOutbox}
    />
  );
}

function RootDocument({ children }: { children: ReactNode }) {
  return <StudioDocument installAs={APP_NAME}>{children}</StudioDocument>;
}
