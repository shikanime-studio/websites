import { existsSync, readFileSync } from "node:fs";
import { parseEnv } from "node:util";

const vars = new URL("../../.dev.vars", import.meta.url);

export const {
  /**
   * What signs the sessions of a run. The local database has keys that were
   * sealed with the secret of development, so that one is used where it is set.
   */
  BETTER_AUTH_SECRET: secret = "only-for-the-browser-tests-0123456789",
  /** What Stripe signs with what it tells the server of a run. */
  STRIPE_WEBHOOK_SECRET: webhookSecret = "",
} = existsSync(vars) ? parseEnv(readFileSync(vars, "utf8")) : {};
