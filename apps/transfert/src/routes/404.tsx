import { StudioNotFound } from "@shikanime-studio/design";
import { studioPageHead } from "@shikanime-studio/foundation/head";
import { createFileRoute } from "@tanstack/react-router";

export const Route = createFileRoute("/404")({
  component: StudioNotFound,
  head: () => studioPageHead("notFound", "Transfert"),
});
