import { PageShell, StudioPageHeader } from "@shikanime-studio/design";
import { useViewInAddress } from "@shikanime-studio/design/router";
import * as Address from "@shikanime-studio/foundation/address";
import { createFileRoute } from "@tanstack/react-router";
import { Schema } from "effect";
import { Following as FollowingComponent } from "../components/following/Following";
import { useWords } from "../i18n/messages";
import { FOLLOWING_TABS } from "../lib/following";

export const Route = createFileRoute("/following")({
  validateSearch: Schema.toStandardSchemaV1(
    Schema.Struct({
      open: Address.orNothing(Address.text),
      tab: Address.orNothing(Schema.Literals(FOLLOWING_TABS)),
    }),
  ),
  component: FollowingPage,
});

function FollowingPage() {
  const t = useWords();
  const { tab } = Route.useSearch();
  const [, show] = useViewInAddress("tab");
  return (
    <PageShell>
      <StudioPageHeader
        kicker={t("following.kicker")}
        lede={t("following.lead")}
        title={t("nav.following")}
      />
      <FollowingComponent onTab={show} tab={tab} />
    </PageShell>
  );
}
