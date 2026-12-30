import { createFileRoute } from "@tanstack/react-router";
import { env } from "cloudflare:workers";
import { identity } from "../../lib/auth";
import { FADE_SITE } from "../../lib/config";
import { createD1Database } from "../../lib/db";
import { mayOpen } from "../../lib/links/link-pass";
import { allowReading, answerLinks } from "../../lib/links/linked-files";
import { findTransfer } from "../../lib/transfer-store";

const origins = [FADE_SITE];

/** What is behind a link, for Fade, which takes photos in from it. */
export const Route = createFileRoute("/rpc/links")({
  server: {
    handlers: {
      OPTIONS: ({ request }) => allowReading(request, origins),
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
            mayOpen(env.BETTER_AUTH_SECRET, transfer, headers, identity.userOf),
        }),
    },
  },
});
