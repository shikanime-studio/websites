import { createFileRoute, redirect } from "@tanstack/react-router";

/** Where Hikari had its shoots, which keep their number here. */
export const Route = createFileRoute("/commissions/$id")({
  beforeLoad: ({ params }) => {
    throw redirect({ to: "/sorties/$id", params, statusCode: 301 });
  },
});
