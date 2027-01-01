import { forStudioPages } from "@shikanime-studio/foundation/studio-pages";
import { createFileRoute } from "@tanstack/react-router";
import { SITE } from "../../lib/config";
import { handleNewsPlaces } from "../../rpc/news-places";

const answer = ({ request }: { request: Request }) =>
  forStudioPages(request, handleNewsPlaces, { site: SITE });

/** Every app calls this one, so its pages are let in from elsewhere. */
export const Route = createFileRoute("/rpc/news-places")({
  server: {
    handlers: { POST: answer, OPTIONS: answer },
  },
});
