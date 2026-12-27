import * as fc from "fast-check";
import { describe, expect, it } from "vitest";
import { moved, SORTIES } from "./moved";

const HIKARI = "https://hikari.shikanime.studio";

/** Any address of Hikari, the odd ones too: "//evil.example" is a path. */
const address = fc
  .tuple(fc.webPath(), fc.option(fc.webQueryParameters(), { nil: "" }))
  .chain(([path, query]) =>
    fc.constantFrom("", "/", "//evil.example", "/s/", "/commissions/").map(
      (start) => new URL(`${HIKARI}${start}${path}${query && `?${query}`}`),
    ),
  )
  .filter(({ origin, pathname }) => origin === HIKARI && pathname !== "/sw.js");

const method = fc.constantFrom("GET", "HEAD", "POST", "PUT", "DELETE");

describe("an address of Hikari", () => {
  it("leads to the same page on Sorties, and nowhere else", async () => {
    await fc.assert(
      fc.property(address, method, (from, how) => {
        const answer = moved(new Request(from, { method: how }));
        const to = new URL(answer.headers.get("location")!);
        expect(to.origin).toBe(SORTIES);
        expect(to.pathname + to.search).toBe(from.pathname + from.search);
      }),
    );
  });

  it("can come back: no browser keeps the redirect, and it asks the same", async () => {
    await fc.assert(
      fc.property(address, method, (from, how) => {
        expect(moved(new Request(from, { method: how })).status).toBe(307);
      }),
    );
  });
});

describe("the worker that Hikari left in browsers", () => {
  it("is answered here, whatever is asked with it", async () => {
    await fc.assert(
      fc.property(fc.webQueryParameters(), (query) => {
        const answer = moved(new Request(`${HIKARI}/sw.js?${query}`));
        expect(answer.status).toBe(200);
        expect(answer.headers.get("content-type")).toMatch(/^text\/javascript/);
      }),
    );
  });

  it("empties what it kept and removes itself", async () => {
    await fc.assert(
      fc.asyncProperty(fc.uniqueArray(fc.string()), async (names) => {
        const kept = new Set(names);
        const steps = new Map<string, (event: unknown) => void>();
        let isRegistered = true;
        const self = {
          addEventListener: (name: string, step: () => void) =>
            steps.set(name, step),
          skipWaiting: () => {},
          registration: {
            unregister: async () => {
              isRegistered = false;
            },
          },
        };
        const caches = {
          keys: async () => [...kept],
          delete: async (name: string) => kept.delete(name),
        };
        const code = await moved(new Request(`${HIKARI}/sw.js`)).text();
        // eslint-disable-next-line no-new-func -- it is what a browser runs
        new Function("self", "caches", code)(self, caches);
        let done: unknown;
        steps.get("activate")!({
          waitUntil: (work: unknown) => {
            done = work;
          },
        });
        await done;
        expect(kept.size).toBe(0);
        expect(isRegistered).toBe(false);
      }),
    );
  });
});
