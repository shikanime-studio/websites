import { createHash } from "node:crypto";
import { Effect, Redacted } from "effect";
import * as fc from "fast-check";
import { afterEach, describe, expect, it, vi } from "vitest";
import * as SignIn from "./sign-in";

const returnTo = fc.webUrl({ validSchemes: ["https"] });
const code = fc.string({ minLength: 1, maxLength: 40 });
const key = fc.stringMatching(/^sk-or-v1-[0-9a-f]{40,64}$/);

interface Exchange {
  readonly code: string;
  readonly code_verifier: string;
  readonly code_challenge_method: string;
}

const hashed = (text: string) =>
  createHash("sha256").update(text).digest("base64url");

/** The provider, played: it checks that who ends the sign-in began it. */
function provider(challenge: string, right: string, given: object) {
  const asked: Array<string> = [];
  vi.stubGlobal("fetch", (address: string, init: RequestInit) => {
    asked.push(address);
    const sent: Exchange = JSON.parse(String(init.body));
    const isRight =
      sent.code === right &&
      sent.code_challenge_method === "S256" &&
      hashed(sent.code_verifier) === challenge;
    return Promise.resolve(
      isRight
        ? Response.json(given)
        : Response.json({ error: sent }, { status: 403 }),
    );
  });
  return asked;
}

const begin = async (at: string) => {
  const begun = await Effect.runPromise(SignIn.begin);
  const address = await Effect.runPromise(SignIn.addressOf(begun, at));
  return { search: new URL(address).searchParams, address, begun };
};

afterEach(() => {
  vi.unstubAllGlobals();
});

describe("signing in at a provider", () => {
  it("gives a key to who began it, and never shows its secret before", () =>
    fc.assert(
      fc.asyncProperty(returnTo, code, key, async (at, given, made) => {
        const { search, address, begun } = await begin(at);
        expect(new URL(address).host).toBe("openrouter.ai");
        expect(search.get("callback_url")).toBe(at);
        expect(address).not.toContain(Redacted.value(begun.verifier));
        provider(search.get("code_challenge") ?? "", given, { key: made });
        const back = new URLSearchParams({ code: given, state: begun.state });
        const own = await Effect.runPromise(SignIn.end(begun, `?${back}`));
        expect(own.provider).toBe("openrouter");
        expect(Redacted.value(own.key)).toBe(made);
        expect(JSON.stringify(own)).not.toContain(made);
      }),
      { numRuns: 50 },
    ));

  it("asks nothing for a link that is not of this sign-in", () =>
    fc.assert(
      fc.asyncProperty(code, fc.string(), async (given, state) => {
        const { search, begun } = await begin("https://fade.test/");
        const asked = provider(search.get("code_challenge") ?? "", given, {});
        const back = new URLSearchParams({ code: given, state }).toString();
        for (const [kept, from, reason] of [
          [begun, back, "notBegun"],
          [null, back, "notBegun"],
          [begun, "", "calledOff"],
          [begun, "?error=access_denied", "calledOff"],
        ] as const) {
          const failed = await Effect.runPromise(
            Effect.flip(SignIn.end(kept, from)),
          );
          expect(failed.reason).toBe(reason);
        }
        expect(asked).toEqual([]);
      }),
      { numRuns: 50 },
    ));

  it("says why there is no key, and nothing of what was sent", () =>
    fc.assert(
      fc.asyncProperty(code, async (given) => {
        const [mine, other] = [
          await begin("https://fade.test/"),
          await begin("https://fade.test/"),
        ];
        const back = new URLSearchParams({
          ...{ code: given, state: mine.begun.state },
        }).toString();
        const end = () =>
          Effect.runPromise(Effect.flip(SignIn.end(mine.begun, back)));
        provider(other.search.get("code_challenge") ?? "", given, {});
        const refused = await end();
        expect(refused.reason).toBe("refused");
        expect(JSON.stringify(refused)).not.toContain(
          Redacted.value(mine.begun.verifier),
        );
        provider(mine.search.get("code_challenge") ?? "", given, { key: "no" });
        expect((await end()).reason).toBe("unreadable");
        vi.stubGlobal("fetch", () =>
          Promise.reject(new TypeError("Failed to fetch")),
        );
        expect((await end()).reason).toBe("away");
      }),
      { numRuns: 20 },
    ));
});
