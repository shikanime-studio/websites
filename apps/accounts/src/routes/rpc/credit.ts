import { createFileRoute } from "@tanstack/react-router";
import { answerCredit } from "../../lib/credit/credit-server";
import { isOpenTo } from "../../lib/credit/open";
import { telemetry } from "../../lib/telemetry";
import { openDatabase } from "../../platform";

/** What the servers of the other apps ask, in their own name. */
export const Route = createFileRoute("/rpc/credit")({
  server: {
    handlers: {
      POST: ({ request }) =>
        answerCredit(request, { db: openDatabase(), isOpenTo, telemetry }),
    },
  },
});
