import { useAtomValue } from "@effect/atom-react";
import {
  PageShell,
  StudioContentLoading,
  StudioPageHeader,
} from "@shikanime-studio/design";
import { nothingOwn } from "@shikanime-studio/foundation/failure";
import { FailureText } from "@shikanime-studio/foundation/failure-text";
import { createFileRoute } from "@tanstack/react-router";
import { match } from "effect/reactivity/AsyncResult";
import { AppUsage } from "../../components/usage/AppUsage";
import { useWords } from "../../i18n/messages";
import { usageAtom } from "../../lib/atoms";

export const Route = createFileRoute("/settings/usage")({
  // Theirs alone, and read with the cookies of the browser.
  ssr: "data-only",
  component: UsagePage,
});

function Apps() {
  return match(useAtomValue(usageAtom), {
    onInitial: () => <StudioContentLoading />,
    onFailure: ({ cause }) => <FailureText cause={cause} own={nothingOwn} />,
    onSuccess: ({ value }) =>
      value.map((usage) => <AppUsage key={usage.app} usage={usage} />),
  });
}

function UsagePage() {
  const t = useWords();
  return (
    <PageShell>
      <StudioPageHeader lede={t("usage.lead")} title={t("usage")} />
      <div className="flex max-w-3xl flex-col gap-6">
        <Apps />
      </div>
    </PageShell>
  );
}
