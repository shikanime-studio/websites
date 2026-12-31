import { languages } from "@shikanime-studio/design/i18n/languages";
import { studioWords } from "@shikanime-studio/design/i18n/studio-words";
import { NotAuthorized } from "@shikanime-studio/sdk/not-authorized";
import { NotSignedIn } from "@shikanime-studio/sdk/session";
import { TooFast } from "@shikanime-studio/sdk/too-fast";
import { OutOfCapacity } from "@shikanime-studio/std/out-of-capacity";
import { Cause, Effect, Exit, Match, Schema } from "effect";
import { RpcClientDefect, RpcClientError } from "effect/rpc/RpcClientError";
import * as fc from "fast-check";
import { describe, expect, it } from "vitest";
import { capacityWords } from "./capacity-words";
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

const reader = fc
  .record({
    language: fc.constantFrom(...languages.map(({ code }) => code)),
    isOnline: fc.boolean(),
  })
  .map((at) => ({ ...at, words: studioWords[at.language] }));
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

describe("a service without capacity", () => {
  const met = fc
    .option(fc.integer({ min: 0, max: Date.UTC(2100, 0) }))
    .map((until) => new OutOfCapacity({ until }));

  it("is the one thing said, whichever error it came in", async () => {
    class Away extends Schema.TaggedError<Away>()("Away", {
      message: Schema.String,
    }) {}
    await fc.assert(
      fc.property(reader, met, (at, error) => {
        const sent: unknown = Schema.encodeSync(OutOfCapacity)(error);
        const call = new RpcClientError({
          reason: new RpcClientDefect({ message: "No array", cause: sent }),
        });
        const own = () => "Away";
        const said = capacityWords(error, at.language);
        expect(toWords(Cause.fail(error), own, at)).toBe(said);
        expect(toWords(Cause.fail(call), own, at)).toBe(said);
        expect(
          toWords(Cause.fail(new Away({ message: error.message })), own, at),
        ).toBe(said);
        expect(said).not.toContain("{time}");
      }),
    );
  });

  it("says when it works again on the clock of who reads it", () => {
    const midnight = new OutOfCapacity({ until: Date.UTC(2027, 0, 1) });
    expect(capacityWords(midnight, "en", "Europe/Paris")).toBe(
      "The service is out of capacity. It works again from 01:00.",
    );
    expect(capacityWords(midnight, "ja", "Asia/Tokyo")).toContain("9:00");
  });

  it("is told from too much at once, which passes in a minute", async () => {
    await fc.assert(
      fc.property(reader, (at) => {
        const call = new RpcClientError({
          reason: new RpcClientDefect({
            message: "No array",
            cause: new TooFast(),
          }),
        });
        expect(toWords(Cause.fail(call), own, { ...at, isOnline: true })).toBe(
          at.words.failedTooFast,
        );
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
