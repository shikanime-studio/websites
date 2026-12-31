import { studioPageHead } from "@shikanime-studio/foundation/head";
import { createFileRoute } from "@tanstack/react-router";
import { NotFound } from "../components/pages/NotFound";

export const Route = createFileRoute("/404")({
  component: NotFound,
  head: () => studioPageHead("notFound", "Support"),
});
