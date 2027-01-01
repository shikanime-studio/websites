import { layer as sendingIn } from "@shikanime-studio/transfert-sdk/sending";
import { createFileRoute } from "@tanstack/react-router";
import { createAuth, identity } from "../../lib/auth";
import { TRANSFERT_SITE } from "../../lib/config";
import { answerTransfert } from "../../lib/transfert/server";
import { openDatabase } from "../../platform";
import { accounts } from "../../schema";

/** Lets a page of Fade send photos with a link of Transfert. */
export const Route = createFileRoute("/rpc/transfert")({
  server: {
    handlers: {
      POST: ({ request }) =>
        answerTransfert(request, {
          identity: identity.layer,
          sending: sendingIn({ site: TRANSFERT_SITE }),
          auth: createAuth,
          db: openDatabase,
          accounts,
        }),
    },
  },
});
