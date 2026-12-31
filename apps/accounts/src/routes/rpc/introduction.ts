import { forStudioPages } from "@shikanime-studio/foundation/studio-pages";
import { createFileRoute } from "@tanstack/react-router";
import { SITE } from "../../lib/config";
import { handleIntroduction } from "../../rpc/introduction";

const answer = ({ request }: { request: Request }) =>
  forStudioPages(request, handleIntroduction, { site: SITE });

/** The pages of every app ask this, so they are let in from elsewhere. */
export const Route = createFileRoute("/rpc/introduction")({
  server: {
    handlers: { POST: answer, OPTIONS: answer },
  },
});
