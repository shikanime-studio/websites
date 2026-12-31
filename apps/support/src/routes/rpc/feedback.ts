import { forStudioPages } from "@shikanime-studio/foundation/studio-pages";
import { createFileRoute } from "@tanstack/react-router";
import { SITE } from "../../lib/config";
import { handleFeedback } from "../../rpc/feedback";

const answer = ({ request }: { request: Request }) =>
  forStudioPages(request, handleFeedback, { site: SITE });

/** The pages of every app send feedback here, so they are let in. */
export const Route = createFileRoute("/rpc/feedback")({
  server: { handlers: { POST: answer, OPTIONS: answer } },
});
