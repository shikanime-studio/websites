import { createFileRoute } from "@tanstack/react-router";
import { answerCredit } from "../../lib/credit/credit-server";
import { isOpenTo } from "../../lib/credit/open";
import { createD1Database } from "../../lib/db";
import { telemetry } from "../../lib/telemetry";

/** What the servers of the other apps ask, in their own name. */
export const Route = createFileRoute("/rpc/credit")({
  server: {
    handlers: {
      POST: ({ request }) =>
        answerCredit(request, { db: createD1Database(), isOpenTo, telemetry }),
    },
  },
});
