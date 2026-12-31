import { useAtomValue } from "@effect/atom-react";
import {
  PageShell,
  StudioContentLoading,
  StudioPageHeader,
} from "@shikanime-studio/design";
import { currentLanguage } from "@shikanime-studio/design/i18n";
import { orNothing, text } from "@shikanime-studio/foundation/address";
import { nothingOwn } from "@shikanime-studio/foundation/failure";
import { FailureText } from "@shikanime-studio/foundation/failure-text";
import { pageHead } from "@shikanime-studio/foundation/head";
import { createFileRoute } from "@tanstack/react-router";
import { Schema } from "effect";
import { match } from "effect/reactivity/AsyncResult";
import { Credit } from "../../components/credit/Credit";
import { AppUsage } from "../../components/usage/AppUsage";
import { useWords, wordIn } from "../../i18n/messages";
import { usageAtom } from "../../lib/atoms";

/** `paid` is the payment at Stripe that someone comes back from. */
const Search = Schema.Struct({ paid: orNothing(text) });

export const Route = createFileRoute("/settings/usage")({
  validateSearch: Schema.toStandardSchemaV1(Search),
  // Theirs alone, and read with the cookies of the browser.
  ssr: "data-only",
  component: UsagePage,
  head: () => pageHead(wordIn(currentLanguage(), "usage"), "Accounts"),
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
      <StudioPageHeader title={t("usage")} />
      <div className="flex max-w-3xl flex-col gap-6">
        <Apps />
        <Credit paid={Route.useSearch().paid} />
      </div>
    </PageShell>
  );
}
