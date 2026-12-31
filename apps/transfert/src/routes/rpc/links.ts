import { createFileRoute } from "@tanstack/react-router";
import { Effect } from "effect";
import { identity } from "../../lib/auth";
import { FADE_SITE } from "../../lib/config";
import { createD1Database } from "../../lib/db";
import { decided } from "../../lib/decided";
import { mayOpen } from "../../lib/links/link-pass";
import { allowReading, answerLinks } from "../../lib/links/linked-files";
import { allowedPolicy } from "../../lib/policy";
import { authSecret } from "../../lib/secrets";
import { findTransfer } from "../../lib/transfer-store";

const origins = [FADE_SITE];

/** What is behind a link, for Fade, which takes photos in from it. */
export const Route = createFileRoute("/rpc/links")({
  server: {
    handlers: {
      OPTIONS: ({ request }) =>
        allowReading(request, origins, Effect.runSync(decided(allowedPolicy))),
      POST: ({ request }) =>
        answerLinks(request, {
          origins,
          find: async (id) => {
            const found = await findTransfer(createD1Database(), id);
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
