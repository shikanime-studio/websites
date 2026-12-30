import { createFileRoute, redirect } from "@tanstack/react-router";
import { projectsSearch } from "../lib/address";

/** Where the projects were, and where other apps lead. */
export const Route = createFileRoute("/projects")({
  validateSearch: projectsSearch,
  beforeLoad: ({ search }) => {
    throw redirect({ to: "/", search, replace: true });
  },
});
