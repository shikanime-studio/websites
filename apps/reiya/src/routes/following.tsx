import { PageShell, StudioPageHeader } from "@shikanime-studio/design";
import { currentLanguage } from "@shikanime-studio/design/i18n";
import { useViewInAddress } from "@shikanime-studio/design/router";
import * as Address from "@shikanime-studio/foundation/address";
import { pageHead } from "@shikanime-studio/foundation/head";
import { createFileRoute } from "@tanstack/react-router";
import { Schema } from "effect";
import { Following as FollowingComponent } from "../components/following/Following";
import { useWords, wordIn } from "../i18n/messages";
import { KINDS } from "../lib/kinds";

export const Route = createFileRoute("/following")({
  validateSearch: Schema.toStandardSchemaV1(
    Schema.Struct({
      open: Address.orNothing(Address.text),
      tab: Address.orNothing(Schema.Literals(KINDS)),
    }),
  ),
  component: FollowingPage,
  head: () => pageHead(wordIn(currentLanguage(), "nav.following"), "Reiya"),
});

function FollowingPage() {
  const t = useWords();
  const { tab } = Route.useSearch();
  const [, show] = useViewInAddress("tab");
  return (
    <PageShell>
      <StudioPageHeader
        kicker={t("following.kicker")}
        title={t("nav.following")}
      />
      <FollowingComponent onTab={show} tab={tab} />
    </PageShell>
  );
}
