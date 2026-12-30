import { createFileRoute, redirect } from "@tanstack/react-router";
import { readRequest } from "../lib/sortie/board";

/** Where a sortie was made once. Links to it still open the start page. */
export const Route = createFileRoute("/new")({
  validateSearch: readRequest,
  beforeLoad: ({ search }) => {
    throw redirect({ to: "/", search, replace: true });
  },
});
