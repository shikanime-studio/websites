import { logDefect } from "@shikanime-studio/foundation/failure";
import { createFileRoute } from "@tanstack/react-router";
import { Effect } from "effect";
import { useEffect } from "react";
import { TRANSFERT_SITE } from "../lib/config";
import { settleHandedOver } from "../lib/releases/handed-over";

const parents = import.meta.env.DEV ? "http://localhost:*" : TRANSFERT_SITE;

/**
 * What Transfert opens out of sight once photos of Fade have a link, so that it
 * is with their release also when nobody comes back.
 */
export const Route = createFileRoute("/handed-over")({
  headers: () => ({
    "content-security-policy": `frame-ancestors ${parents}`,
  }),
  component: HandedOverPage,
});

function HandedOverPage() {
  useEffect(() => {
    // The next visit of Fade tries it again.
    Effect.runFork(
      settleHandedOver.pipe(
        Effect.tapCause(logDefect),
        Effect.ignore({ log: true }),
      ),
    );
  }, []);
  return null;
}
