import { createFileRoute } from "@tanstack/react-router";
import { Effect } from "effect";
import { identity } from "../../lib/auth";
import { READING_SITES } from "../../lib/config";
import { decided } from "../../lib/decided";
import { mayOpen } from "../../lib/links/link-pass";
import { allowReading, answerLinks } from "../../lib/links/linked-files";
import { allowedPolicy, zipPolicy } from "../../lib/policy";
import { authSecret } from "../../lib/secrets";
import { findTransfer } from "../../lib/transfer-store";
import { openDatabase } from "../../platform";

/** What is behind a link, for the pages of the other apps. */
export const Route = createFileRoute("/rpc/links")({
  server: {
    handlers: {
      OPTIONS: ({ request }) =>
        allowReading(
          request,
          READING_SITES,
          Effect.runSync(decided(allowedPolicy)),
        ),
      POST: ({ request }) =>
        answerLinks(request, {
          origins: READING_SITES,
          zipped: Effect.runSync(decided(zipPolicy)),
          find: async (id) => {
            const found = await findTransfer(openDatabase(), id);
            if (!found) return null;
            const isReceived = found.received !== null;
            return { ...found, transfer: { ...found.transfer, isReceived } };
          },
          mayOpen: (transfer, headers) =>
            mayOpen(
              Effect.runSync(authSecret),
              transfer,
              headers,
              identity.userOf,
            ),
        }),
    },
  },
});
