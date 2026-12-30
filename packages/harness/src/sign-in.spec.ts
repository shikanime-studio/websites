import { createHash } from "node:crypto";
import { Effect, Redacted } from "effect";
import * as fc from "fast-check";
import { afterEach, describe, expect, it, vi } from "vitest";
import * as OwnKey from "./own-key";
import * as SignIn from "./sign-in";

const id = fc.constantFrom(...OwnKey.ProviderId.literals);
const returnTo = fc.webUrl({ validSchemes: ["https"] });
const code = fc.string({ minLength: 1, maxLength: 40 });
const starts = { openrouter: "sk-or-v1-", huggingface: "hf_oauth_" };
const rest = fc.stringMatching(/^[0-9a-f]{40,64}$/);

const pages = {
  openrouter: "https://openrouter.ai/auth",
  huggingface: "https://huggingface.co/oauth/authorize",
};

const hashed = (text: string) =>
  createHash("sha256").update(text).digest("base64url");

type Fields = Partial<Record<string, string>>;

const fieldsOf = ({ body }: RequestInit): Fields =>
  body instanceof URLSearchParams
    ? Object.fromEntries(body)
    : JSON.parse(String(body));

/** The provider, played: it checks that who ends the sign-in began it. */
function provider(began: URLSearchParams, right: string, key: string) {
  const asked: Array<string> = [];
  vi.stubGlobal("fetch", (address: string, init: RequestInit) => {
    asked.push(address);
    const sent = fieldsOf(init);
    const isRight =
      sent.code === right &&
      hashed(sent.code_verifier ?? "") === began.get("code_challenge") &&
      // Those that know the app want the same of it as before.
      (sent.client_id ?? null) === began.get("client_id") &&
      (sent.redirect_uri ?? null) === began.get("redirect_uri");
    return Promise.resolve(
      isRight
        ? Response.json(
            address.includes("openrouter") ? { key } : { access_token: key },
          )
        : Response.json({ error: sent }, { status: 403 }),
    );
  });
  return asked;
}

const begin = async (which: OwnKey.ProviderId, at: string) => {
  const begun = await Effect.runPromise(SignIn.begin(which, at));
  const address = await Effect.runPromise(SignIn.addressOf(begun));
  return { search: new URL(address).searchParams, address, begun };
};

afterEach(() => {
  vi.unstubAllGlobals();
});

describe("signing in at a provider", () => {
  it("gives a key to who began it, and never shows its secret before", () =>
    fc.assert(
      fc.asyncProperty(
        id,
        returnTo,
        code,
        rest,
        async (which, at, given, end) => {
          const made = starts[which] + end;
          const { search, address, begun } = await begin(which, at);
          const { origin, pathname } = new URL(address);
          expect(origin + pathname).toBe(pages[which]);
          expect(search.get("callback_url") ?? search.get("redirect_uri")).toBe(
            at,
          );
          expect(address).not.toContain(Redacted.value(begun.verifier));
          provider(search, given, made);
          const back = new URLSearchParams({ code: given, state: begun.state });
          const others = await Promise.all(
            OwnKey.ProviderId.literals.map((other) => begin(other, at)),
          );
          const access = await Effect.runPromise(
            SignIn.end(
              [...others.map((other) => other.begun), begun],
              `?${back}`,
            ),
          );
          expect(access.provider).toBe(which);
          expect(Redacted.value(access.key)).toBe(made);
          expect(JSON.stringify(access)).not.toContain(made);
        },
      ),
      { numRuns: 50 },
    ));

  it("tells who the app is as the provider is told of it", () =>
    fc.assert(
      fc.asyncProperty(returnTo, async (at) => {
        const { search } = await begin("huggingface", at);
        const said = SignIn.clientDocument("Fade", at);
        expect(said.client_id).toBe(search.get("client_id"));
        expect(said.client_id).toBe(new URL(at).origin + SignIn.clientPath);
        expect(said.redirect_uris).toContain(search.get("redirect_uri"));
      }),
    ));

  it("asks nothing for a link that is not of a sign-in here", () =>
    fc.assert(
      fc.asyncProperty(id, code, fc.string(), async (which, given, state) => {
        const { search, begun } = await begin(which, "https://fade.test/");
        const asked = provider(search, given, "");
        const back = new URLSearchParams({ code: given, state }).toString();
        for (const [kept, from, reason] of [
          [[begun], back, "notBegun"],
          [[], back, "notBegun"],
          [[begun], "", "calledOff"],
          [[begun], "?error=access_denied", "calledOff"],
          [[begun], "?error=invalid_client", "broken"],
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
      fc.asyncProperty(id, code, async (which, given) => {
        const [mine, other] = [
          await begin(which, "https://fade.test/"),
          await begin(which, "https://fade.test/"),
        ];
        const back = new URLSearchParams({
          ...{ code: given, state: mine.begun.state },
        }).toString();
        const end = () =>
          Effect.runPromise(Effect.flip(SignIn.end([mine.begun], back)));
        provider(other.search, given, "");
        const refused = await end();
        expect(refused.reason).toBe("refused");
        expect(JSON.stringify(refused)).not.toContain(
          Redacted.value(mine.begun.verifier),
        );
        provider(mine.search, given, "no");
        expect((await end()).reason).toBe("unreadable");
        vi.stubGlobal("fetch", () =>
          Promise.reject(new TypeError("Failed to fetch")),
        );
        expect((await end()).reason).toBe("away");
      }),
      { numRuns: 20 },
    ));
});
