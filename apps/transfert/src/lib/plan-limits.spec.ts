import type { LimitName } from "@shikanime-studio/flags/plans";
import type { Platform } from "../testings/platform";
import { execFileSync } from "node:child_process";
import { mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { limits, studioLimits } from "@shikanime-studio/flags/plans";
import { Effect, Struct } from "effect";
import * as fc from "fast-check";
import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";
import { getPlatformProxy } from "wrangler";
import { inAccounts, newPerson, startPlatform } from "../testings/platform";
import { limitFor, sendingRules } from "./plan-limits";

/**
 * The limits as the app reads them, with a database, flags and a pace that are
 * Cloudflare's own, run here. The flags have rules, which are read as those of
 * the live ones are.
 */
vi.setConfig({ testTimeout: 60_000 });

const env = vi.hoisted((): Partial<Cloudflare.Env> => ({}));
vi.mock("../platform", async () => {
  const { flagshipProvider } =
    await import("@shikanime-studio/flags/cloudflare");
  const { openD1 } = await import("@shikanime-studio/platform/cloudflare");
  return {
    openDatabase: () => openD1(env.DB!),
    get flags() {
      return flagshipProvider(env.FLAGS!);
    },
    get paces() {
      return { sending: env.SENDING_PACE };
    },
  };
});

const run = Effect.runPromise;
const App = "022a4cc6-d6d3-4e4a-b8e6-0271836f3c64";
const store = mkdtempSync(join(tmpdir(), "flags-"));
/** Under the name of the app, Wrangler would think that it runs already. */
const config = join(store, "wrangler.json");
const changed = 7 * 1024 ** 3;

let platform: Platform;
let flags: Awaited<ReturnType<typeof getPlatformProxy<Cloudflare.Env>>>;
/** Who is on the plan `studio`, by their id here. */
let lucky: string;

const flag = (key: string, ...options: string[]) =>
  execFileSync(
    "pnpm",
    [
      ...["exec", "wrangler", "flagship", "flags", "create", App, key],
      ...["--local", "--persist-to", store, "--config", config, ...options],
    ],
    { stdio: "pipe" },
  );

beforeAll(async () => {
  writeFileSync(config, JSON.stringify({ name: "flags-of-the-tests" }));
  platform = await startPlatform();
  ({ id: lucky } = await newPerson(platform));
  flag(
    "plan",
    ...["-V", "standard=standard", "-V", "studio=studio"],
    ...["--default", "standard"],
    ...["--rule", `serve=studio; when=targetingKey in [${inAccounts(lucky)}]`],
  );
  flag(
    limits.transferBytes.key,
    ...["-V", `usual=${String(limits.transferBytes.standard)}`],
    ...["-V", `changed=${String(changed)}`, "--default", "usual"],
    ...["--rule", "serve=changed; when=plan equals studio"],
  );
  flags = await getPlatformProxy<Cloudflare.Env>({
    persist: { path: join(store, "v3") },
  });
  Object.assign(env, {
    DB: platform.env.DB,
    FLAGS: flags.env.FLAGS,
    SENDING_PACE: flags.env.SENDING_PACE,
  });
}, 120_000);
afterAll(async () => {
  await Promise.all([platform.dispose(), flags.dispose()]);
  rmSync(store, { recursive: true });
});

describe("what the plan of someone allows", () => {
  it("is what the flags say of their plan, and else the table", async () => {
    expect(await run(limitFor(lucky, "transferBytes"))).toBe(changed);
    expect(await run(sendingRules.mostFor(lucky))).toBe(changed);
    // This one has no flag.
    expect(await run(limitFor(lucky, "driveBytes"))).toBe(
      limits.driveBytes.studio,
    );
  });

  it("has a limit for everyone together too", async () => {
    // It has no flag.
    expect(await run(sendingRules.mostOfAll)).toBe(
      studioLimits.transfertBytes.most,
    );
  });

  it("is the usual for everyone else, known to Accounts or not", async () => {
    const limit = fc.constantFrom<LimitName>(...Struct.keys(limits));
    await fc.assert(
      fc.asyncProperty(limit, fc.boolean(), async (limit, isKnown) => {
        const person = isKnown
          ? (await newPerson(platform)).id
          : crypto.randomUUID();
        expect(await run(limitFor(person, limit))).toBe(limits[limit].standard);
      }),
      { numRuns: 20 },
    );
  });
});

describe("the pace of making links", () => {
  it("holds up who is past it, and nobody else", async () => {
    const [fast, calm] = [crypto.randomUUID(), crypto.randomUUID()];
    // Twice what a minute takes, as the minute may turn on the way.
    let held = 0;
    for (let asked = 0; asked < 61; asked++) {
      if (await run(sendingRules.isTooFast(fast))) held++;
    }
    expect(held).toBeGreaterThan(0);
    expect(held).toBeLessThanOrEqual(31);
    expect(await run(sendingRules.isTooFast(calm))).toBe(false);
  });
});
