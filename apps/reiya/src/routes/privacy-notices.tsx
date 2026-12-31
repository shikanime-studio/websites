import { createFileRoute, redirect } from "@tanstack/react-router";

/** The old address of Reiya's own notice. */
export const Route = createFileRoute("/privacy-notices")({
  beforeLoad: () => {
    throw redirect({
      to: "/legal/$page",
      params: { page: "privacy" },
      statusCode: 302,
    });
  },
});
