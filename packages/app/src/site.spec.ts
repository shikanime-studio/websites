import * as fc from "fast-check";
import { describe, expect, it } from "vitest";
import { siteOf } from "./site";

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
