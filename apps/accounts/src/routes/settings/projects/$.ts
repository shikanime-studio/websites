import { createFileRoute, redirect } from "@tanstack/react-router";
import { FADE_SITE } from "../../../lib/config";

/** Projects moved to Fade with their ids, so old addresses still lead there. */
export const Route = createFileRoute("/settings/projects/$")({
  beforeLoad: ({ params: { _splat: project } }) => {
    throw redirect({
      href: `${FADE_SITE}/shared${project ? `/${encodeURIComponent(project)}` : ""}`,
    });
  },
});
