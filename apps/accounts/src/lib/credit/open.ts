import type { BooleanFlags } from "@shikanime-studio/flags";
import { flagshipProvider } from "@shikanime-studio/flags/cloudflare";
import { resolveFlags } from "@shikanime-studio/flags/server";
import { env } from "cloudflare:workers";
import { Effect } from "effect";

/**
 * An experiment, so it is closed to who no flag names. A development server
 * can't read flags, and is open to all.
 */
const flags = {
  payAsYouGo: { key: "pay-as-you-go", fallback: import.meta.env.DEV },
} satisfies BooleanFlags;

/** Whether someone can add credit and pay with it, by their id. */
export const isOpenTo = (person: string): Effect.Effect<boolean> =>
  Effect.map(
    resolveFlags({ provider: flagshipProvider(env.FLAGS), person, flags }),
    ({ payAsYouGo }) => payAsYouGo,
  );
