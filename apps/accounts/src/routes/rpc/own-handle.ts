import { forStudioPages } from "@shikanime-studio/foundation/studio-pages";
import { createFileRoute } from "@tanstack/react-router";
import { identity } from "../../lib/auth";
import { SITE } from "../../lib/config";
import { answerOwnHandle } from "../../lib/handles/own-handle-server";
import { telemetry } from "../../lib/telemetry";
import { openDatabase } from "../../platform";

const choose = (request: Request) =>
  answerOwnHandle(request, {
    db: openDatabase,
    identity: identity.layer,
    telemetry,
  });

const answer = ({ request }: { request: Request }) =>
  forStudioPages(request, choose, { site: SITE });

/** An app that needs a handle has it chosen on its own page. */
export const Route = createFileRoute("/rpc/own-handle")({
  server: {
    handlers: { POST: answer, OPTIONS: answer },
  },
});
