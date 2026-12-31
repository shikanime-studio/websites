// @vitest-environment node
import { oneTapApps } from "@shikanime-studio/accounts-sdk/one-tap";
import * as fc from "fast-check";
import { describe, expect, it } from "vitest";
import { forStudioPages, isStudioOrigin } from "./studio-pages";

const site = "https://accounts.shikanime.studio";
const studio = fc
  .constantFrom(...Object.keys(oneTapApps))
  .map((app) => `https://${app}.shikanime.studio`);
/** The studio's own site, which has two addresses. */
const home = fc.constantFrom(
  "https://shikanime.studio",
  "https://www.shikanime.studio",
);
const local = fc.nat({ max: 65_535 }).map((port) => `http://localhost:${port}`);
const label = fc.stringMatching(/^[a-z]{1,12}$/);
/** Close to those of the studio, and not of it. */
const elsewhere = fc.oneof(
  fc.webUrl().map((url) => new URL(url).origin),
  fc.oneof(studio, home).map((origin) => origin.replace("https:", "http:")),
  fc
    .tuple(fc.oneof(studio, home), label)
    .map(([origin, end]) => `${origin}.${end}`),
  fc.tuple(studio, label).map(([origin, end]) => `${origin}${end}`),
  label.map((name) => `https://${name}-fade.shikanime.studio`),
  label.map((name) => `http://localhost.${name}`),
  fc.constant("null"),
);

const asking = (origin: string | null, method: string) =>
  new Request(`${site}/rpc/news`, {
    method,
    headers: origin === null ? {} : { origin },
  });

describe("who may call an app from its pages", () => {
  it("is every page of the studio's apps, and of its site", async () => {
    await fc.assert(
      fc.asyncProperty(
        fc.oneof(studio, home),
        fc.constantFrom("POST", "OPTIONS"),
        fc.string(),
        async (origin, method, body) => {
          const response = await forStudioPages(
            asking(origin, method),
            () => Promise.resolve(new Response(body, { status: 200 })),
            { site, isDevelopment: false },
          );
          expect(response.ok).toBe(true);
          expect(response.headers.get("access-control-allow-origin")).toBe(
            origin,
          );
          expect(response.headers.get("access-control-allow-credentials")).toBe(
            "true",
          );
          expect(response.headers.get("vary")).toContain("origin");
          expect(await response.text()).toBe(method === "POST" ? body : "");
        },
      ),
    );
  });

  it("is no page of another site, which is not answered at all", async () => {
    await fc.assert(
      fc.asyncProperty(
        elsewhere,
        fc.constantFrom("POST", "OPTIONS"),
        async (origin, method) => {
          let answered = false;
          const response = await forStudioPages(
            asking(origin, method),
            () => {
              answered = true;
              return Promise.resolve(new Response());
            },
            { site, isDevelopment: false },
          );
          expect(answered).toBe(false);
          expect(response.status).toBe(403);
          expect(response.headers.has("access-control-allow-origin")).toBe(
            false,
          );
        },
      ),
    );
  });

  it("is a page on this computer in development, and only then", async () => {
    await fc.assert(
      fc.property(local, (origin) => {
        expect(isStudioOrigin(origin, true)).toBe(true);
        expect(isStudioOrigin(origin, false)).toBe(false);
      }),
    );
  });

  it("is a server too, which no page can pass for", async () => {
    const response = await forStudioPages(
      asking(null, "POST"),
      () => Promise.resolve(new Response("told")),
      { site, isDevelopment: false },
    );
    expect(await response.text()).toBe("told");
    expect(response.headers.has("access-control-allow-origin")).toBe(false);
  });
});
