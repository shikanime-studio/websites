import { SignIn } from "@shikanime-studio/harness";
import { createFileRoute } from "@tanstack/react-router";
import { signedInPage } from "../../lib/ask/sign-in";

/**
 * Who Fade is, for the providers that a person signs in at for a model. They
 * read it here, so Fade has no account and no secret with them.
 */
export const Route = createFileRoute("/.well-known/oauth-cimd")({
  server: {
    handlers: {
      GET: ({ request }) => {
        const page = new URL(signedInPage, request.url).href;
        return Response.json(SignIn.clientDocument("Fade", page), {
          headers: { "cache-control": "public, max-age=3600" },
        });
      },
    },
  },
});
