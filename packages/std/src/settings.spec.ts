import { Config, Effect, Option, Redacted } from "effect";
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
