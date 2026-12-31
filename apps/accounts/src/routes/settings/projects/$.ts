import { createFileRoute, redirect } from "@tanstack/react-router";
import { FADE_SITE } from "../../../lib/config";

/** Projects moved to Fade, so old addresses still lead there. */
export const Route = createFileRoute("/settings/projects/$")({
  beforeLoad: () => {
    throw redirect({ href: FADE_SITE });
  },
});
