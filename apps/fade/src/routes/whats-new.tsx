import { StudioFrame } from "@shikanime-studio/design";
import { studioPageHead } from "@shikanime-studio/foundation/head";
import { WhatsNew } from "@shikanime-studio/foundation/whats-new";
import { createFileRoute } from "@tanstack/react-router";
import { Navbar } from "../components/navigation/Navbar";
import { TabBar } from "../components/navigation/TabBar";
import { plans } from "../i18n/roadmap";
import { changes } from "../i18n/whats-new";
import { workspaceSearch } from "../lib/address";
import { searchOf } from "../lib/workspace/workspaces";

export const Route = createFileRoute("/whats-new")({
  component: WhatsNewPage,
  validateSearch: workspaceSearch,
  head: () => studioPageHead("whatsNew", "Fade"),
});

/** The open photos stay open behind this page. */
function WhatsNewPage() {
  const { workspace } = Route.useSearch();
  return (
    <StudioFrame
      header={<Navbar search={searchOf(workspace)} />}
      tabs={<TabBar />}
    >
      <WhatsNew app="fade" changes={changes} plans={plans} />
    </StudioFrame>
  );
}
