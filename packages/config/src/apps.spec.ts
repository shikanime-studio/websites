import { join } from "node:path";
import { expect, it } from "vitest";
import { unstable_readConfig as readConfig } from "wrangler";
import { appsIn } from "./apps";

const root = join(import.meta.dirname, "../../..");

it.each(appsIn(root))("$name tells Cloudflare what goes wrong", ({ name }) => {
  const config = join(root, "apps", name, "wrangler.jsonc");
  expect(readConfig({ config }).observability).toEqual({
    redact_query_string: true,
    issues: { enabled: true },
    logs: { enabled: true, invocation_logs: true },
    traces: { enabled: true },
  });
});
