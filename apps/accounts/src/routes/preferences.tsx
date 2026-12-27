import { StudioSettings } from "@shikanime-studio/design/settings";
import { createFileRoute } from "@tanstack/react-router";

/** Not under `/settings`, which is the account, for who is signed in. */
export const Route = createFileRoute("/preferences")({
  component: StudioSettings,
});
