import { callersOf } from "@shikanime-studio/sdk/caller";
import { createFileRoute } from "@tanstack/react-router";
import { ACCOUNTS_SITE, SITE } from "../../lib/config";
import { answerFiles } from "../../lib/delivery/files-server";
import { services } from "../../rpc/server";

const callerOf = callersOf({
  accountsSite: ACCOUNTS_SITE,
  access: "sorties-files",
  site: SITE,
});

/** Where another app sends files to a sortie, for someone who allowed it. */
export const Route = createFileRoute("/rpc/files")({
  server: {
    handlers: {
      POST: ({ request }) => answerFiles(request, { callerOf, services }),
    },
  },
});
