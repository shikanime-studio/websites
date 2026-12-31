import type { SiteName } from "@shikanime-studio/sdk/site";
import { Selector } from "@astryxdesign/core/Selector";
import { useAtomRefresh } from "@effect/atom-react";
import { oneTapApps } from "@shikanime-studio/accounts-sdk/one-tap";
import {
  PageShell,
  studioApps,
  StudioPageHeader,
} from "@shikanime-studio/design";
import { currentLanguage } from "@shikanime-studio/design/i18n";
import { Feedback } from "@shikanime-studio/foundation/feedback";
import { subjectOf } from "@shikanime-studio/foundation/feedback/subject";
import { publicHome } from "@shikanime-studio/foundation/public-page";
import { FeedbackApp } from "@shikanime-studio/support-sdk/feedback";
import { createFileRoute } from "@tanstack/react-router";
import { Schema, Struct } from "effect";
import { InboxLink } from "../components/tickets/InboxLink";
import { OwnTickets } from "../components/tickets/OwnTickets";
import { useWords, wordIn } from "../i18n/messages";
import { SITE } from "../lib/config";
import { ownTicketsAtom } from "../rpc/client";

const isSubject = Schema.is(FeedbackApp);
const online = new Set<string>(studioApps.map(({ name }) => name));

/** The whole studio first, then each app that people can open. */
const subjects: readonly SiteName[] = [
  "support",
  ...Struct.keys(oneTapApps).filter((app) => online.has(oneTapApps[app])),
];

export const Route = createFileRoute("/")({
  validateSearch: ({ about }): { about?: SiteName } =>
    isSubject(about) ? { about } : {},
  head: () => {
    const language = currentLanguage();
    return publicHome({
      site: SITE,
      name: "Support",
      title: wordIn(language, "app.title"),
      description: wordIn(language, "app.description"),
      language,
    });
  },
  component: HomePage,
});

function HomePage() {
  const t = useWords();
  const { about = "support" } = Route.useSearch();
  const navigate = Route.useNavigate();
  const readOwn = useAtomRefresh(ownTicketsAtom);
  return (
    <PageShell>
      <StudioPageHeader actions={<InboxLink />} title={t("home.title")} />
      <div className="grid items-start grid-cols-[minmax(0,1fr)] gap-10 lg:grid-cols-2">
        <Feedback
          app={about}
          ask={t("home.ask")}
          onSent={readOwn}
          sendLabel={t("home.send")}
          supportSite={SITE}
          title={t("home.new")}
        >
          <Selector
            label={t("home.about")}
            onChange={(next) =>
              void navigate({
                search:
                  isSubject(next) && next !== "support" ? { about: next } : {},
                replace: true,
              })
            }
            options={subjects.map((app) => ({
              label: subjectOf(app),
              value: app,
            }))}
            value={about}
            width="100%"
          />
        </Feedback>
        <OwnTickets />
      </div>
    </PageShell>
  );
}
