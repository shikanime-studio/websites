import { Settings } from "@shikanime-studio/std";
import { Duration, Effect, Exit } from "effect";
import * as fc from "fast-check";
import { describe, expect, it } from "vitest";
import { companionPolicy } from "./policy";

const told = (settings: object) =>
  Effect.runSyncExit(Settings.decided(settings)(companionPolicy));

const amount = fc.integer({ min: 1, max: 65_535 });
const npmName = fc.stringMatching(/^@[a-z]{1,9}\/[a-z-]{1,9}@\d\.\d{1,3}\.\d$/);

describe("what the companion decides", () => {
  it("is what its variables say", async () => {
    await fc.assert(
      fc.property(
        fc.record({ port: amount, greeting: amount, adapter: npmName }),
        ({ port, greeting, adapter }) => {
          const policy = Effect.runSync(
            told({
              STUDIO_COMPANION_PORT: String(port),
              STUDIO_GREETING_TIME: `${greeting} seconds`,
              STUDIO_CODEX_ADAPTER: adapter,
            }),
          );
          expect(policy.port).toBe(port);
          expect(Duration.toSeconds(policy.greeting)).toBe(greeting);
          expect(policy.adapters.codex).toBe(adapter);
        },
      ),
    );
  });

  it("takes no adapter that a shell would read as more than a name", async () => {
    await fc.assert(
      fc.property(
        ...[npmName, fc.constantFrom(" ", "&", ";", "|", "$", "`", '"', "%")],
        (name, sign) => {
          const settings = { STUDIO_CLAUDE_ADAPTER: `${name}${sign}x` };
          expect(Exit.isFailure(told(settings))).toBe(true);
        },
      ),
    );
  });
});
