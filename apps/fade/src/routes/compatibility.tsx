import { createFileRoute, redirect } from "@tanstack/react-router";

/** It had a page of its own, which may be in someone's bookmarks. */
export const Route = createFileRoute("/compatibility")({
  beforeLoad: () => {
    throw redirect({ to: "/settings", hash: "compatibility", replace: true });
  },
});
