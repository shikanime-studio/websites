import { Layer } from "effect";
import * as fc from "fast-check";
import { describe, expect, it } from "vitest";
import { ApiPeriod, limitApi } from "./api-limit";

const Site = "https://sorties.shikanime.studio";

/** Counts as Cloudflare does, for as long as a test lasts. */
function paceOf(most: number) {
  const counts = new Map<string, number>();
  return {
    counts,
    limit: ({ key }: { key: string }) => {
      const count = (counts.get(key) ?? 0) + 1;
      counts.set(key, count);
      return Promise.resolve({ success: count <= most });
    },
  };
}

const askerByCookie = (headers: Headers) =>
  Promise.resolve(headers.get("cookie"));

/** An app where the cookie is the name of who asks. */
function appWith(most: number, askers = [askerByCookie]) {
  const people = paceOf(most);
  const addresses = paceOf(most);
  let answered = 0;
  const ask = (
    path: string,
    headers: Record<string, string> = {},
    method = "POST",
  ) =>
    limitApi(
      { site: Site, askers, people, addresses, telemetry: Layer.empty },
      new Request(new URL(path, Site), { method, headers }),
      () => {
        answered += 1;
        return new Response("done");
      },
    );
  return { ask, people, addresses, answered: () => answered };
}

const segment = fc.stringMatching(/^[a-z0-9]{1,8}$/);
const name = fc.stringMatching(/^[a-z]{1,8}$/);
const most = fc.integer({ min: 1, max: 6 });
/** Every address of an API, also those that nobody has written yet. */
const apiPath = fc
  .tuple(
    fc.constantFrom("/api/", "/rpc/", "/rpc", "/mcp", "/projects/one/api/"),
    fc.array(segment, { maxLength: 3 }),
  )
  .map(([start, rest]) =>
    start.endsWith("/") ? start + rest.join("/") : start,
  )
  .filter((path) => !/^\/api\/auth(?:\/|$)/.test(path));

describe("the limit on every API", () => {
  it("lets each person ask so often, and holds up nobody else", async () => {
    await fc.assert(
      fc.asyncProperty(
        most,
        fc.uniqueArray(name, { minLength: 2, maxLength: 4 }),
        fc.array(apiPath, { minLength: 7, maxLength: 12 }),
        async (limit, [eager = "", ...others], paths) => {
          const app = appWith(limit);
          for (const [index, path] of paths.entries()) {
            const { status } = await app.ask(path, { cookie: eager });
            expect(status).toBe(index < limit ? 200 : 429);
          }
          expect(app.answered()).toBe(limit);
          for (const cookie of others) {
            expect((await app.ask("/rpc", { cookie })).status).toBe(200);
          }
          expect(app.addresses.counts.size).toBe(0);
        },
      ),
    );
  });

  it("says when to try again, the same way for every API", async () => {
    await fc.assert(
      fc.asyncProperty(apiPath, async (path) => {
        const answer = await appWith(0).ask(path, { cookie: "ada" });
        expect(answer.status).toBe(429);
        expect(answer.headers.get("retry-after")).toBe(String(ApiPeriod));
        expect(answer.headers.get("cache-control")).toBe("no-store");
        expect(await answer.json()).toEqual({ _tag: "TooFast" });
      }),
    );
  });

  it("counts who is not signed in by the address Cloudflare gives", async () => {
    await fc.assert(
      fc.asyncProperty(
        fc.ipV4(),
        fc.ipV4(),
        apiPath,
        async (one, two, path) => {
          fc.pre(one !== two);
          const { ask, people } = appWith(1);
          const from = (address: string) => ({ "cf-connecting-ip": address });
          expect((await ask(path, from(one))).status).toBe(200);
          // What they write themselves changes nothing.
          const lie = { ...from(one), "x-forwarded-for": two };
          expect((await ask(path, lie)).status).toBe(429);
          expect((await ask(path, from(two))).status).toBe(200);
          expect(people.counts.size).toBe(0);
        },
      ),
    );
  });

  it("counts a home with many addresses of IPv6 once", async () => {
    const group = fc.integer({ min: 1, max: 0xffff });
    await fc.assert(
      fc.asyncProperty(
        fc.array(group, { minLength: 4, maxLength: 4 }),
        fc.array(fc.array(group, { minLength: 4, maxLength: 4 }), {
          minLength: 2,
          maxLength: 5,
        }),
        async (home, devices) => {
          const { ask, addresses } = appWith(1);
          for (const device of devices) {
            const address = [...home, ...device]
              .map((part) => part.toString(16))
              .join(":");
            await ask("/rpc", { "cf-connecting-ip": address });
          }
          expect([...addresses.counts.values()]).toEqual([devices.length]);
        },
      ),
    );
  });

  it("leaves pages, questions of browsers and Better Auth alone", async () => {
    await fc.assert(
      fc.asyncProperty(
        fc.array(
          segment.filter((part) => part !== "api" && part !== "rpc"),
          { maxLength: 3 },
        ),
        segment,
        async (page, call) => {
          const { ask, people } = appWith(0);
          const ada = { cookie: "ada" };
          expect((await ask(`/${page.join("/")}`, ada, "GET")).status).toBe(
            200,
          );
          expect((await ask(`/api/auth/${call}`, ada)).status).toBe(200);
          expect((await ask(`/api/${call}`, ada, "OPTIONS")).status).toBe(200);
          expect(people.counts.size).toBe(0);
        },
      ),
    );
  });

  it("counts by address when a way to know someone fails", async () => {
    const broken = () => Promise.reject(new Error("Accounts is away"));
    const { ask, addresses } = appWith(1, [broken]);
    const headers = { cookie: "ada", "cf-connecting-ip": "192.0.2.1" };
    expect((await ask("/rpc", headers)).status).toBe(200);
    expect((await ask("/rpc", headers)).status).toBe(429);
    expect(addresses.counts.size).toBe(1);
  });
});
