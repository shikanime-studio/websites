import { Settings } from "@shikanime-studio/std";
import { Effect, Result } from "effect";
import * as fc from "fast-check";
import { describe, expect, it } from "vitest";
import { siteConfig, siteOf } from "./site";

const name = fc.constantFrom(
  "accounts" as const,
  "fade" as const,
  "reiya" as const,
  "sorties" as const,
  "transfert" as const,
);

describe("the address of an app", () => {
  it("is its own under shikanime.studio once deployed", async () => {
    await fc.assert(
      fc.property(name, (app) => {
        expect(siteOf(app, undefined, false)).toBe(
          `https://${app}.shikanime.studio`,
        );
      }),
    );
  });

  it("is on this computer in development", async () => {
    await fc.assert(
      fc.property(name, (app) => {
        expect(new URL(siteOf(app, undefined, true)).hostname).toBe(
          "localhost",
        );
      }),
    );
  });

  it("is the one it is given, wherever it runs", async () => {
    await fc.assert(
      fc.property(
        name,
        fc.webUrl(),
        fc.boolean(),
        (app, url, isDevelopment) => {
          expect(siteOf(app, url, isDevelopment)).toBe(url);
        },
      ),
    );
  });

  it("is an origin, which other addresses are made from", async () => {
    await fc.assert(
      fc.property(name, fc.boolean(), (app, isDevelopment) => {
        const site = siteOf(app, undefined, isDevelopment);
        expect(new URL(site).origin).toBe(site);
      }),
    );
  });
});

describe("the setting for the address of an app", () => {
  const read = (app: Parameters<typeof siteConfig>[0], SITE?: string) =>
    Effect.runSync(
      Effect.result(Settings.from({ SITE })(siteConfig(app, "SITE"))),
    );

  it("is the one it is given, or else its own", async () => {
    await fc.assert(
      fc.property(name, fc.webUrl(), (app, url) => {
        const { origin } = new URL(url);
        expect(read(app, origin)).toEqual(Result.succeed(origin));
        expect(read(app)).toEqual(Result.succeed(siteOf(app)));
      }),
    );
  });

  it("refuses anything but an origin, and says which setting it is", async () => {
    const wrong = fc.oneof(
      fc.webUrl().map((url) => `${new URL(url).origin}/`),
      fc.stringMatching(/^[a-z]{1,10}$/),
    );
    await fc.assert(
      fc.property(name, wrong, (app, text) => {
        const answer = read(app, text);
        expect(Result.isFailure(answer) && answer.failure.message).toContain(
          "SITE",
        );
      }),
    );
  });
});
