import { existsSync, readFileSync } from "node:fs";
import { parseEnv } from "node:util";

const vars = new URL("../../.dev.vars", import.meta.url);

const { BETTER_AUTH_SECRET = "only-for-the-browser-tests-0123456789" } =
  existsSync(vars) ? parseEnv(readFileSync(vars, "utf8")) : {};

/**
 * What signs the sessions of a run. The local database has keys that were
 * sealed with the secret of development, so that one is used where it is set.
 */
export const secret = BETTER_AUTH_SECRET;
