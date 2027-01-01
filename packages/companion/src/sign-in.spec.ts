import type { TestAccounts } from "./testings/accounts";
import type { Program, ProgramOptions } from "./testings/program";
import { existsSync, readFileSync } from "node:fs";
import { request } from "node:http";
import { Effect } from "effect";
import * as fc from "fast-check";
import { describe, expect, it, vi } from "vitest";
import { open } from "./page";
import { startAccounts } from "./testings/accounts";
import { layerPage } from "./testings/companion";
import { site, startProgram } from "./testings/program";

/** The program signs in with a stand-in for Accounts, and then lets Fade in. */

async function withAccounts(
  use: (program: Program, accounts: TestAccounts) => Promise<void>,
  options: ProgramOptions & { readonly isRefusing?: boolean } = {},
): Promise<void> {
  const accounts = await startAccounts(options);
  const program = await startProgram(["codex"], {
    ...options,
    port: 0,
    settings: { STUDIO_ACCOUNTS: accounts.site },
  });
  try {
    await use(program, accounts);
  } finally {
    await program.stop();
    await accounts.stop();
  }
}

const linksOf = ({ said }: Program) =>
  Array.from(said().matchAll(/this page: (\S+)/g), ([, link]) => link ?? "");

/** The page that the program names, once it does. */
const linkOf = (program: Program) =>
  vi.waitUntil(() => linksOf(program).at(0), { timeout: 5000 });

const connect = (program: Program, secret: string) =>
  open({ port: program.port, secret }).pipe(
    Effect.as("welcome"),
    Effect.scoped,
    Effect.provide(layerPage()),
    Effect.orElseSucceed(() => "turned away"),
    Effect.runPromise,
  );

/** Where the browser is sent to, one step at a time. */
async function step(address: string): Promise<string> {
  const { headers } = await fetch(address, { redirect: "manual" });
  return headers.get("location") ?? "nowhere";
}

/** The same as a website would ask, with its own name. */
const statusFor = (address: string, host: string) =>
  new Promise<number | undefined>((resolve, reject) => {
    request(address, { headers: { host } }, (response) => {
      response.resume();
      resolve(response.statusCode);
    })
      .on("error", reject)
      .end();
  });

describe("signing in from the program", () => {
  it("keeps the key that Accounts gives, and lets Fade in with it", () =>
    withAccounts(
      async (program, { key, renewal }) => {
        expect(await connect(program, key)).toBe("turned away");
        const asking = await step(await linkOf(program));
        const back = await step(asking);
        expect(await step(back)).toBe(`${site}/settings?section=ai`);
        const kept: unknown = JSON.parse(readFileSync(program.kept, "utf8"));
        expect(kept).toEqual({ key, renewal: renewal() });
        expect(await connect(program, key)).toBe("welcome");
        // It was for one sign-in.
        await expect(step(back)).rejects.toThrow();
      },
      { isNew: true },
    ));

  it("takes nothing from a website, or without the right state", () =>
    withAccounts(
      async (program) => {
        const link = await linkOf(program);
        await fc.assert(
          fc.asyncProperty(fc.string(), fc.domain(), async (text, host) => {
            const query = new URLSearchParams({ state: text, code: text });
            const wrong = `${link}callback?${query.toString()}`;
            expect((await fetch(wrong)).status).toBe(404);
            expect(await statusFor(link, host)).toBe(404);
          }),
          { numRuns: 20 },
        );
        expect(existsSync(program.kept)).toBe(false);
      },
      { isNew: true },
    ));

  it("says so when Accounts gives no key", () =>
    withAccounts(
      async (program, accounts) => {
        const back = await step(await step(await linkOf(program)));
        expect(await step(back)).toBe(`${accounts.site}/sign-in-failed`);
        expect(existsSync(program.kept)).toBe(false);
      },
      { isNew: true, isRefusing: true },
    ));

  it("asks once more when a page belongs to someone else", () =>
    withAccounts(async (program, { key }) => {
      expect(await connect(program, program.secret)).toBe("welcome");
      expect(linksOf(program)).toEqual([]);
      expect(await connect(program, key)).toBe("turned away");
      const link = await linkOf(program);
      expect(await connect(program, key)).toBe("turned away");
      await step(await step(await step(link)));
      expect(await connect(program, key)).toBe("welcome");
      expect(linksOf(program)).toEqual([link]);
    }));
});
