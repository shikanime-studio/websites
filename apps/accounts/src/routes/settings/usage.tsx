import {
  PageShell,
  StudioContentLoading,
  StudioPageHeader,
  StudioTogether,
} from "@shikanime-studio/design";
import { currentLanguage } from "@shikanime-studio/design/i18n";
import { orNothing, text } from "@shikanime-studio/foundation/address";
import { nothingOwn } from "@shikanime-studio/foundation/failure";
import { pageHead } from "@shikanime-studio/foundation/head";
import { Loaded } from "@shikanime-studio/foundation/loading/loaded";
import { NotLoaded } from "@shikanime-studio/foundation/loading/not-loaded";
import { createFileRoute } from "@tanstack/react-router";
import { Schema } from "effect";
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
  return (
    <Loaded
      atom={usageAtom}
      failed={(unread) => <NotLoaded {...unread} own={nothingOwn} />}
      waiting={<StudioContentLoading />}
    >
      {(apps) =>
        apps.map((usage) => <AppUsage key={usage.app} usage={usage} />)
      }
    </Loaded>
  );
}

function UsagePage() {
  const t = useWords();
  return (
    <PageShell>
      <StudioPageHeader title={t("usage")} />
      <div className="flex max-w-3xl flex-col gap-6">
        <StudioTogether waiting={<StudioContentLoading />}>
          <Apps />
          <Credit paid={Route.useSearch().paid} />
        </StudioTogether>
      </div>
    </PageShell>
  );
}
