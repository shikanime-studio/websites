import { createFileRoute, redirect } from "@tanstack/react-router";

/** Where a sortie was made once. Links to it still open the start page. */
export const Route = createFileRoute("/new")({
  beforeLoad: () => {
    throw redirect({ to: "/", search: {}, replace: true });
  },
});
