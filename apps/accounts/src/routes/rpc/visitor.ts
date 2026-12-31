import { forStudioPages } from "@shikanime-studio/foundation/studio-pages";
import { createFileRoute } from "@tanstack/react-router";
import { SITE } from "../../lib/config";
import { handleVisitor } from "../../rpc/visitor";

const answer = ({ request }: { request: Request }) =>
  forStudioPages(request, handleVisitor, { site: SITE });

/** The site of the studio calls this one, so its pages are let in. */
export const Route = createFileRoute("/rpc/visitor")({
  server: {
    handlers: { POST: answer, OPTIONS: answer },
  },
});
