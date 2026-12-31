import { createFileRoute, redirect } from "@tanstack/react-router";

/** Where shared projects had a page of their own. */
export const Route = createFileRoute("/shared/")({
  beforeLoad: () => {
    throw redirect({ to: "/", replace: true });
  },
});
