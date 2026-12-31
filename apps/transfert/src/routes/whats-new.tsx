import { studioPageHead } from "@shikanime-studio/foundation/head";
import { WhatsNew } from "@shikanime-studio/foundation/whats-new";
import { createFileRoute } from "@tanstack/react-router";
import { plans } from "../i18n/roadmap";
import { changes } from "../i18n/whats-new";

export const Route = createFileRoute("/whats-new")({
  component: () => <WhatsNew app="transfert" changes={changes} plans={plans} />,
  head: () => studioPageHead("whatsNew", "Transfert"),
});
