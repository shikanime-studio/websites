import { forStudioPages } from "@shikanime-studio/foundation/studio-pages";
import { createFileRoute } from "@tanstack/react-router";
import { SITE } from "../../lib/config";
import { handleLocalKey } from "../../rpc/local-key";

const answer = ({ request }: { request: Request }) =>
  forStudioPages(request, handleLocalKey, { site: SITE });

/** Every app calls this one, so its pages are let in from elsewhere. */
export const Route = createFileRoute("/rpc/local-key")({
  server: {
    handlers: { POST: answer, OPTIONS: answer },
  },
});
