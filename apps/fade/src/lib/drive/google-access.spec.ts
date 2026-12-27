import { Effect } from "effect";
import { TestClock } from "effect/testing";
import * as fc from "fast-check";
import { afterEach, describe, expect, it, vi } from "vitest";
import { connectGoogle, forgetGoogle, googleToken } from "./google-access";

const Scope = "https://www.googleapis.com/auth/drive.file";
const Minute = 60_000;

/** Google's script, with the answer that its window gives. */
const answerWith = (answer: object | { readonly type: string }) =>
  vi.stubGlobal("google", {
    accounts: {
      oauth2: {
        initTokenClient: (options: {
          callback: (answer: object) => void;
          error_callback: (error: object) => void;
        }) => ({
          requestAccessToken: () =>
            "type" in answer
              ? options.error_callback(answer)
              : options.callback(answer),
        }),
      },
    },
  });
const run = <A, E>(effect: Effect.Effect<A, E>) =>
  Effect.runPromise(Effect.provide(effect, TestClock.layer()));

afterEach(() => {
  vi.unstubAllGlobals();
  sessionStorage.clear();
});

describe("googleToken", () => {
  it("gives the access for as long as it lasts, less a minute", async () => {
    await fc.assert(
      fc.property(
        fc.integer({ min: 1, max: 7200 }),
        fc.integer({ min: 0, max: 7200 }),
        async (lasts, later) => {
          answerWith({ access_token: "a", expires_in: lasts, scope: Scope });
          const tag = await run(
            Effect.gen(function* () {
              yield* connectGoogle;
              yield* TestClock.adjust(later * 1000);
              return yield* Effect.catch(googleToken, ({ _tag }) =>
                Effect.succeed(_tag),
              );
            }),
          );
          const isGood = later * 1000 < lasts * 1000 - Minute;
          expect(tag).toBe(isGood ? "a" : "Denied");
        },
      ),
    );
  });

  it("is denied for whatever else is kept", async () => {
    await fc.assert(
      fc.property(fc.string(), async (text) => {
        sessionStorage.setItem("fade-google", text);
        const error = await run(Effect.flip(googleToken));
        expect(error._tag).toBe("Denied");
      }),
    );
  });

  it("is forgotten", () => {
    answerWith({ access_token: "a", expires_in: 3600, scope: Scope });
    return run(
      Effect.gen(function* () {
        yield* connectGoogle;
        yield* forgetGoogle;
        expect((yield* Effect.flip(googleToken))._tag).toBe("Denied");
      }),
    );
  });
});

describe("connectGoogle", () => {
  it.each([
    ["a window that was closed", { type: "popup_closed" }],
    ["a no", { error: "access_denied" }],
    [
      "a yes without the files",
      { access_token: "a", expires_in: 3600, scope: "openid" },
    ],
  ])("refuses %s", async (_, answer) => {
    answerWith(answer);
    const error = await run(Effect.flip(connectGoogle));
    expect(error._tag).toBe("GoogleRefused");
    expect(sessionStorage).toHaveLength(0);
  });
});
