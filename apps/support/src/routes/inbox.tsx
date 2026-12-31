import type { FeedbackStateType } from "@shikanime-studio/support-sdk/contract";
import {
  SegmentedControl,
  SegmentedControlItem,
} from "@astryxdesign/core/SegmentedControl";
import { PageShell, StudioPageHeader } from "@shikanime-studio/design";
import { FeedbackState } from "@shikanime-studio/support-sdk/contract";
import { createFileRoute } from "@tanstack/react-router";
import { Schema } from "effect";
import { FeedbackList } from "../components/feedback/FeedbackList";
import { useWords } from "../i18n/messages";

const isState = Schema.is(FeedbackState);

export const Route = createFileRoute("/inbox")({
  validateSearch: ({ show }): { show?: FeedbackStateType } =>
    isState(show) ? { show } : {},
  // Read with the cookies of the browser.
  ssr: "data-only",
  component: Inbox,
});

/** What people wrote. The server says who may read it. */
function Inbox() {
  const t = useWords();
  const { show = "open" } = Route.useSearch();
  const navigate = Route.useNavigate();
  return (
    <PageShell>
      <StudioPageHeader lede={t("inbox.lead")} title={t("inbox.title")} />
      <div className="flex max-w-3xl flex-col gap-4">
        <SegmentedControl
          label={t("inbox.show")}
          onChange={(show) =>
            void navigate({
              search: isState(show) && show !== "open" ? { show } : {},
              replace: true,
            })
          }
          value={show}
        >
          <SegmentedControlItem label={t("inbox.open")} value="open" />
          <SegmentedControlItem label={t("inbox.done")} value="done" />
        </SegmentedControl>
        <FeedbackList state={show} />
      </div>
    </PageShell>
  );
}
