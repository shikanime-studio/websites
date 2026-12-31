import { createFileRoute, redirect } from "@tanstack/react-router";

/** Where one shared project had its page. */
export const Route = createFileRoute("/shared/$project")({
  beforeLoad: () => {
    throw redirect({ to: "/", replace: true });
  },
});
