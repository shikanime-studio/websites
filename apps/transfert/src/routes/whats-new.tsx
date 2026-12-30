import { WhatsNew } from "@shikanime-studio/foundation/whats-new";
import { createFileRoute } from "@tanstack/react-router";
import { changes } from "../i18n/whats-new";

export const Route = createFileRoute("/whats-new")({
  component: () => <WhatsNew changes={changes} />,
});
