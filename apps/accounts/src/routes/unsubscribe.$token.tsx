import { createFileRoute } from "@tanstack/react-router";
import { Schema } from "effect";
import { UnsubscribePage } from "../components/pages/UnsubscribePage";
import { createD1Database } from "../lib/db";
import { stopEmailNews } from "../lib/email/choice";
import { unsubscribing } from "../lib/email/unsubscribing";

const isOutcome = Schema.is(Schema.Literals(["done", "failed"]));

/**
 * Where an email leads to end them, without a sign-in. Only a `POST` does it,
 * as mail programs open the links of an email by themselves (RFC 8058).
 */
export const Route = createFileRoute("/unsubscribe/$token")({
  component: Unsubscribe,
  validateSearch: ({ outcome }: { outcome?: unknown }) =>
    isOutcome(outcome) ? { outcome } : {},
  head: () => ({
    meta: [
      { name: "robots", content: "noindex" },
      { name: "referrer", content: "no-referrer" },
    ],
  }),
  server: {
    handlers: {
      POST: async ({ request, params }) => {
        const owner = unsubscribing().ownerOf(params.token);
        if (owner !== null) await stopEmailNews(createD1Database(), owner);
        const isFromPage = (await request.text()).includes("page=");
        // A mail program asks without a page, and may not follow another.
        if (!isFromPage)
          return new Response(null, { status: owner === null ? 404 : 204 });
        const { pathname } = new URL(request.url);
        const outcome = owner === null ? "failed" : "done";
        return new Response(null, {
          status: 303,
          headers: { location: `${pathname}?outcome=${outcome}` },
        });
      },
    },
  },
});

function Unsubscribe() {
  return <UnsubscribePage outcome={Route.useSearch().outcome} />;
}
