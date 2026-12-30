import * as fc from "fast-check";
import { describe, expect, it } from "vitest";
import { appAt, appNames, apps, sitesOf } from "./apps";
import { nameOf } from "./names";

const settings = fc.record({
  app: fc.constantFrom(...appNames),
  isDevelopment: fc.boolean(),
});

describe("the apps", () => {
  it("are known by the site that their page comes from", async () => {
    await fc.assert(
      fc.property(settings, ({ app, isDevelopment }) => {
        const siteOfApp = sitesOf(isDevelopment);
        expect(appAt(siteOfApp(app), siteOfApp)).toBe(app);
      }),
    );
  });

  it("let no other site in", async () => {
    await fc.assert(
      fc.property(
        settings,
        fc.option(fc.oneof(fc.string(), fc.webUrl()), { nil: undefined }),
        fc.string({ minLength: 1 }),
        ({ app, isDevelopment }, origin, more) => {
          const siteOfApp = sitesOf(isDevelopment);
          const own = appNames.map(siteOfApp);
          if (origin === undefined || !own.includes(origin)) {
            expect(appAt(origin, siteOfApp)).toBeUndefined();
          }
          expect(appAt(`${siteOfApp(app)}${more}`, siteOfApp)).toBe(undefined);
          // Nor does one of the two worlds take a page of the other.
          expect(appAt(sitesOf(!isDevelopment)(app), siteOfApp)).toBe(
            undefined,
          );
        },
      ),
    );
  });

  it("name their tools so that no two are the same", () => {
    const names = appNames.flatMap((app) =>
      Object.keys(apps[app].tools).map((tool) => nameOf(app, tool)),
    );
    expect(new Set(names).size).toBe(names.length);
    // Claude takes no longer ones, with the name of the program in front.
    for (const name of names) expect(name).toMatch(/^[a-z_]{1,40}$/);
  });
});
