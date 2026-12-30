import { StudioNotFound } from "@shikanime-studio/design";
import { createFileRoute } from "@tanstack/react-router";

export const Route = createFileRoute("/404")({
  component: StudioNotFound,
});
