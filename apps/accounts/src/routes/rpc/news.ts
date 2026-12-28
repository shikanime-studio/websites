import { createFileRoute } from "@tanstack/react-router";
import { forStudioPages } from "../../lib/origins";
import { handleNews } from "../../rpc/news";

/** Every app calls this one, so its pages are let in from elsewhere. */
export const Route = createFileRoute("/rpc/news")({
  server: {
    handlers: {
      POST: ({ request }) => forStudioPages(request, handleNews),
      OPTIONS: ({ request }) => forStudioPages(request, handleNews),
    },
  },
});
