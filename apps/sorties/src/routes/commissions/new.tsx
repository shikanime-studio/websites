import { createFileRoute, redirect } from "@tanstack/react-router";

/** Where Hikari had the form, for the bookmarks and the installed apps. */
export const Route = createFileRoute("/commissions/new")({
  beforeLoad: () => {
    throw redirect({
      to: "/new",
      search: { kind: "shoot" },
      statusCode: 301,
    });
  },
});
