import {
  Cause,
  Config,
  Duration,
  Effect,
  Exit,
  Option,
  Redacted,
} from "effect";
import * as fc from "fast-check";
import { describe, expect, it } from "vitest";
import * as Settings from "./settings";

const name = fc.stringMatching(/^[A-Z][A-Z_]{0,20}$/);
const text = fc.string({ minLength: 1 });

describe("settings", () => {
  it("are read by their name, and as late as they are asked for", async () => {
    await fc.assert(
      fc.property(name, text, text, (name, before, after) => {
        const source = { [name]: before };
        const setting = Settings.from(source)(Config.String(name));
        expect(Effect.runSync(setting)).toBe(before);
        source[name] = after;
        expect(Effect.runSync(setting)).toBe(after);
      }),
    );
  });

  it("say which one is missing, and take an empty one for missing", async () => {
    await fc.assert(
      fc.property(name, fc.constantFrom({}, "", undefined), (name, nothing) => {
        const setting = Settings.from({ [name]: nothing });
        expect(
          Effect.runSync(Effect.flip(setting(Config.NonEmptyString(name))))
            .message,
        ).toContain(name);
        if (typeof nothing === "object") return;
        expect(
          Effect.runSync(setting(Config.option(Config.String(name)))),
        ).toEqual(Option.none());
      }),
    );
  });

  it("keep a secret out of what is written down", async () => {
    await fc.assert(
      fc.property(name, fc.uuid(), (name, value) => {
        const secret: Settings.Secret = Settings.from({ [name]: value })(
          Config.Redacted(name),
        );
        const read = Effect.runSync(secret);
        expect(Redacted.value(read)).toBe(value);
        expect(`${String(read)} ${JSON.stringify(read)}`).not.toContain(value);
      }),
    );
  });
});

const days = fc.integer({ min: 1, max: 10_000 });
const readFrom = (value: unknown) => Settings.decided({ N: value });
/** Refused as an error that a log can write down, with the name in it. */
const isRefused = (work: Effect.Effect<unknown>) => {
  const exit = Effect.runSyncExit(work);
  if (Exit.isSuccess(exit)) return false;
  const error = Cause.squash(exit.cause);
  return error instanceof Error && error.message.includes('"N"');
};

describe("what an app decides", () => {
  it("is as usual until the app is told something else", async () => {
    await fc.assert(
      fc.property(fc.nat(), days, days, fc.nat(), (usual, size, told, more) => {
        const nothing = readFrom(undefined);
        expect(Effect.runSync(nothing(Settings.amount("N", usual)))).toBe(
          usual,
        );
        expect(Effect.runSync(nothing(Settings.size("N", size)))).toBe(size);
        // A variable of a Worker is a text, or a number in its JSON.
        for (const value of [more, String(more)]) {
          const read = readFrom(value)(Settings.amount("N", usual));
          expect(Effect.runSync(read)).toBe(more);
        }
        const span = readFrom(`${told} days`)(
          Settings.span("N", Duration.days(size)),
        );
        expect(Duration.toDays(Effect.runSync(span))).toBe(told);
      }),
    );
  });

  it("is refused when it makes no sense, and not taken for the usual", async () => {
    await fc.assert(
      fc.property(days, days, (some, usual) => {
        for (const wrong of [-some, some + 0.5, `${some} days`, "many"]) {
          const read = readFrom(wrong);
          expect(isRefused(read(Settings.amount("N", usual)))).toBe(true);
          expect(isRefused(read(Settings.size("N", usual)))).toBe(true);
        }
        expect(isRefused(readFrom(0)(Settings.size("N", usual)))).toBe(true);
        for (const wrong of [`-${some} days`, "0 days", "Infinity", some]) {
          const read = readFrom(wrong)(Settings.span("N", "1 day"));
          expect(isRefused(read)).toBe(true);
        }
      }),
    );
  });

  it("takes a part of a whole, and no more than the whole", async () => {
    const part = fc.double({ min: 0, max: 1, noNaN: true });
    await fc.assert(
      fc.property(part, part, days, (usual, told, more) => {
        const share = Settings.share("N", usual);
        expect(Effect.runSync(readFrom(undefined)(share))).toBe(usual);
        expect(Effect.runSync(readFrom(String(told))(share))).toBeCloseTo(told);
        for (const wrong of [1 + more, -more, "NaN"]) {
          expect(isRefused(readFrom(wrong)(share))).toBe(true);
        }
      }),
    );
  });
});
