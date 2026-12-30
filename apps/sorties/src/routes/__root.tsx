import type { ErrorComponentProps } from "@tanstack/react-router";
import type { ReactNode } from "react";
import { Button } from "@astryxdesign/core/Button";
import { StudioFrame, StudioKicker } from "@shikanime-studio/design";
import { currentLanguage } from "@shikanime-studio/design/i18n";
import { AssistantLink } from "@shikanime-studio/foundation/assistant/link";
import { studioHead } from "@shikanime-studio/foundation/head";
import { hiddenPages } from "@shikanime-studio/foundation/public-page";
import { StudioDocument, StudioRoot } from "@shikanime-studio/foundation/root";
import { SendChanges } from "@shikanime-studio/foundation/send-changes";
import { createRootRoute, Outlet, useParams } from "@tanstack/react-router";
import appCss from "../assets/global.css?url";
import { AssistantChanges } from "../components/assistant/AssistantChanges";
import { Navbar } from "../components/navigation/Navbar";
import { TabBar } from "../components/navigation/TabBar";
import { NotFound } from "../components/pages/NotFound";
import { changeName } from "../i18n/change-name";
import { catalogs, useWords, wordIn } from "../i18n/messages";
import { assistantLinkAtom } from "../lib/assistant/assistant-link";
import { planAtom } from "../lib/atoms";
import { session } from "../lib/auth-client";
import { ACCOUNTS_SITE, SITE } from "../lib/config";
import { outbox } from "../lib/outbox";

const APP_NAME = "Sorties";

export const Route = createRootRoute({
  head: () => {
    const language = currentLanguage();
    const app = {
      name: APP_NAME,
      title: wordIn(language, "app.title"),
      description: wordIn(language, "app.description"),
    };
    return studioHead({
      css: appCss,
      ...app,
      meta: hiddenPages({ ...app, site: SITE, language }),
    });
  },
  component: RootComponent,
  errorComponent: RootError,
  notFoundComponent: NotFound,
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
  const { token } = useParams({ strict: false });
  return (
    <StudioRoot
      catalogs={catalogs}
      oneTap={{
        accountsSite: ACCOUNTS_SITE,
        app: "sorties",
        // A plan says who is reading it.
        onSignedIn: (registry) => {
          if (token) registry.refresh(planAtom(token));
        },
      }}
      session={session}
    >
      <SendWaiting />
      <AssistantLink link={assistantLinkAtom} />
      <AssistantChanges />
      <StudioFrame header={<Navbar />} tabs={<TabBar />}>
        <Outlet />
      </StudioFrame>
    </StudioRoot>
  );
}

function SendWaiting() {
  const t = useWords();
  return (
    <SendChanges nameOf={(change) => changeName(change, t)} outbox={outbox} />
  );
}

function RootDocument({ children }: { children: ReactNode }) {
  return <StudioDocument installAs={APP_NAME}>{children}</StudioDocument>;
}
