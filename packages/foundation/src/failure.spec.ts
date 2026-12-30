import { studioWords } from "@shikanime-studio/design/i18n/studio-words";
import { NotAuthorized } from "@shikanime-studio/sdk/not-authorized";
import { NotSignedIn } from "@shikanime-studio/sdk/session";
import { TooFast } from "@shikanime-studio/sdk/too-fast";
import { Cause, Effect, Exit, Match, Schema } from "effect";
import { RpcClientDefect, RpcClientError } from "effect/rpc/RpcClientError";
import * as fc from "fast-check";
import { describe, expect, it } from "vitest";
import { ChangeLost } from "./failed-change";
import { askAuth, AuthAway, AuthRefused, toWords } from "./failure";

class NameTaken extends Schema.TaggedError<NameTaken>()("NameTaken", {
  name: Schema.String,
}) {}
class Full extends Schema.TaggedError<Full>()("Full", {}) {}

const own = Match.typeTags<Full | NameTaken, string>()({
  Full: () => "It is full.",
  NameTaken: ({ name }) => `${name} is taken.`,
});

const reader = fc.record({
  words: fc.constantFrom(...Object.values(studioWords)),
  isOnline: fc.boolean(),
});
const text = fc.string({ minLength: 1 });
const refusal = fc.record({
  status: fc.oneof(
    fc.constantFrom(0, 401, 403, 429),
    fc.integer({ min: 400, max: 599 }),
  ),
  code: fc.option(text),
  words: fc.option(text),
});

describe("toWords", () => {
  it("says an app's own errors in its own words", async () => {
    await fc.assert(
      fc.property(reader, fc.string(), (at, name) => {
        expect(toWords(Cause.fail(new NameTaken({ name })), own, at)).toBe(
          `${name} is taken.`,
        );
        expect(toWords(Cause.fail(new Full()), own, at)).toBe("It is full.");
      }),
    );
  });

  it("tells no connection from no answer and from a page that is too old", async () => {
    await fc.assert(
      fc.property(reader, fc.string(), (at, message) => {
        const { words, isOnline } = at;
        const old = new RpcClientError({
          reason: new RpcClientDefect({ message, cause: message }),
        });
        const say = (error: AuthAway | ChangeLost | RpcClientError) =>
          toWords(Cause.fail(error), own, at);
        for (const away of [
          new AuthAway({ cause: message }),
          new ChangeLost(),
        ]) {
          expect(say(away)).toBe(
            isOnline ? words.failedNoAnswer : words.failedOffline,
          );
        }
        expect(say(old)).toBe(
          isOnline ? words.failedTooOld : words.failedOffline,
        );
      }),
    );
  });

  it("uses what Better Auth said where it is translated, and its status otherwise", async () => {
    await fc.assert(
      fc.property(reader, refusal, (at, answer) => {
        const { words } = at;
        const byStatus: Record<number, string> = {
          401: words.failedNotSignedIn,
          403: words.failedNotAllowed,
          429: words.failedTooFast,
        };
        expect(toWords(Cause.fail(new AuthRefused(answer)), own, at)).toBe(
          answer.words ?? byStatus[answer.status] ?? words.failedUnknown,
        );
      }),
    );
  });

  it("has words for what every call can meet, and never shows a defect", async () => {
    await fc.assert(
      fc.property(reader, fc.string(), (at, secret) => {
        const { words } = at;
        const say = (
          cause: Cause.Cause<NotAuthorized | NotSignedIn | TooFast>,
        ) => toWords(cause, own, at);
        expect(say(Cause.fail(new NotSignedIn()))).toBe(
          words.failedNotSignedIn,
        );
        expect(say(Cause.fail(new NotAuthorized()))).toBe(
          words.failedNotAllowed,
        );
        expect(say(Cause.fail(new TooFast()))).toBe(words.failedTooFast);
        expect(say(Cause.die(new Error(secret)))).toBe(words.failedUnknown);
      }),
    );
  });
});

describe("askAuth", () => {
  it("gives the data, or an error that says who failed", async () => {
    await fc.assert(
      fc.asyncProperty(
        fc.jsonValue(),
        fc.option(refusal),
        fc.boolean(),
        async (data, refused, isAway) => {
          const exit = await Effect.runPromiseExit(
            askAuth(() =>
              isAway
                ? Promise.reject(new TypeError("Failed to fetch"))
                : Promise.resolve({
                    data,
                    error: refused && {
                      status: refused.status,
                      code: refused.code ?? undefined,
                      message: refused.words ?? "In English",
                      originalMessage:
                        refused.words === null ? undefined : "In English",
                    },
                  }),
            ),
          );
          if (isAway)
            expect(
              Exit.isFailure(exit) && Cause.squash(exit.cause),
            ).toBeInstanceOf(AuthAway);
          else if (refused)
            expect(
              Exit.isFailure(exit) && Cause.squash(exit.cause),
            ).toMatchObject({ _tag: "AuthRefused", ...refused });
          else expect(exit).toEqual(Exit.succeed(data));
        },
      ),
    );
  });
});
