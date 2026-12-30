import type { ErrorComponentProps } from "@tanstack/react-router";
import type { ReactNode } from "react";
import { Button } from "@astryxdesign/core/Button";
import { studioHead } from "@shikanime-studio/app/head";
import { StudioDocument, StudioRoot } from "@shikanime-studio/app/root";
import { SendChanges } from "@shikanime-studio/app/send-changes";
import { StudioKicker } from "@shikanime-studio/design";
import { currentLanguage } from "@shikanime-studio/design/i18n";
import { hiddenPage } from "@shikanime-studio/design/search/page-tags";
import { createRootRoute, Outlet, useParams } from "@tanstack/react-router";
import appCss from "../assets/global.css?url";
import { Navbar } from "../components/navigation/Navbar";
import { TabBar } from "../components/navigation/TabBar";
import { NotFound } from "../components/pages/NotFound";
import { changeName } from "../i18n/change-name";
import { catalogs, useWords, wordIn } from "../i18n/messages";
import { planAtom } from "../lib/atoms";
import { session } from "../lib/auth-client";
import { ACCOUNTS_SITE } from "../lib/config";
import { outbox } from "../lib/outbox";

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
        hiddenPage,
        { property: "og:title", content: title },
        { property: "og:description", content: description },
        { property: "og:type", content: "website" },
        { name: "twitter:card", content: "summary" },
      ],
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
      <div className="studio-frame">
        <Navbar />
        <main className="flex grow flex-col">
          <Outlet />
        </main>
        <TabBar />
      </div>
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
  return <StudioDocument installAs="Sorties">{children}</StudioDocument>;
}
