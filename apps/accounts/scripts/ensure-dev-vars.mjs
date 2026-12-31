import { randomBytes } from "node:crypto";
import { appendFileSync, existsSync, readFileSync } from "node:fs";

// Local dev/test only: Wrangler needs a secret before the worker can boot, and
// Better Auth needs one for Google before it sends anyone there.
const written = existsSync(".dev.vars")
  ? readFileSync(".dev.vars", "utf8")
  : "";
const missing = Object.entries({
  BETTER_AUTH_SECRET: () => randomBytes(32).toString("base64url"),
  GOOGLE_CLIENT_SECRET: () => "not-a-real-secret",
  STRIPE_SECRET_KEY: () => "sk_test_not_a_real_key",
  STRIPE_WEBHOOK_SECRET: () => randomBytes(32).toString("base64url"),
}).filter(([name]) => !new RegExp(`^${name}=`, "m").test(written));

if (missing.length > 0) {
  const start = written && !written.endsWith("\n") ? "\n" : "";
  appendFileSync(
    ".dev.vars",
    `${start}${missing.map(([name, value]) => `${name}=${value()}\n`).join("")}`,
  );
}
