import { createFileRoute, redirect } from "@tanstack/react-router";
import { isSignedIn } from "../lib/signed-in";

export const Route = createFileRoute("/settings")({
  beforeLoad: async () => {
    // Without an answer it stays closed, and the page says so.
    if (!(await isSignedIn())) throw redirect({ to: "/login" });
  },
});
