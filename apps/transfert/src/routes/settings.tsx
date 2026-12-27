import { StudioSettings } from "@shikanime-studio/design/settings";
import { createFileRoute } from "@tanstack/react-router";

export const Route = createFileRoute("/settings")({
  component: StudioSettings,
});
