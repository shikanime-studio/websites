import { Option } from "effect";
import * as fc from "fast-check";
import { describe, expect, it } from "vitest";
import {
  cookieOf,
  readFlow,
  readPerson,
  readToken,
  writeFlow,
} from "./studio-flow";

const some = fc.string({ minLength: 1 });
const flow = fc.record({ state: some, verifier: some, isQuiet: fc.boolean() });
const answerOf = (body: unknown) => new Response(JSON.stringify(body));

describe("the cookie of someone who signs in", () => {
  it("comes back as it was, among other cookies", async () => {
    await fc.assert(
      fc.property(flow, fc.stringMatching(/^[a-z]+$/), (flow, name) => {
        const sent = new Request("https://fade.test", {
          headers: { cookie: `first=1; ${name}=${writeFlow(flow)}; last=2` },
        });
        fc.pre(name !== "first");
        const cookie = cookieOf(sent, name);
        expect(Option.getOrNull(readFlow(cookie))).toEqual(flow);
      }),
    );
  });

  it("is none for whatever else is there", async () => {
    await fc.assert(
      fc.property(fc.anything(), (cookie) => {
        expect(Option.isNone(readFlow(cookie))).toBe(true);
      }),
    );
  });
});

describe("cookieOf", () => {
  it("never fails, whatever the browser sends", async () => {
    await fc.assert(
      fc.property(fc.stringMatching(/^[\x21-\x7E]*$/), some, (cookie, name) => {
        const sent = new Request("https://fade.test", { headers: { cookie } });
        expect(() => cookieOf(sent, name)).not.toThrow();
      }),
    );
  });
});

describe("what Accounts answers", () => {
  it("is a token, or none", async () => {
    await fc.assert(
      fc.property(some, async (access_token) => {
        const token = await readToken(answerOf({ access_token, scope: "" }));
        expect(Option.getOrNull(token)?.access_token).toBe(access_token);
      }),
    );
    await fc.assert(
      fc.property(fc.string(), async (body) => {
        expect(Option.isNone(await readToken(new Response(body)))).toBe(true);
      }),
    );
  });

  it("is a person, known by their address when they have no name", async () => {
    const maybe = fc.option(fc.string(), { nil: undefined });
    const person = fc.record({
      sub: some,
      email: some,
      name: maybe,
      picture: maybe,
    });
    await fc.assert(
      fc.property(person, async (told) => {
        expect(Option.getOrNull(await readPerson(answerOf(told)))).toEqual({
          ...{ id: told.sub, email: told.email },
          ...{ name: told.name ?? told.email, image: told.picture ?? null },
        });
      }),
    );
  });

  it("is no one without an id or an address", async () => {
    const wrong = fc.constantFrom("", null, undefined, 1);
    await fc.assert(
      fc.property(
        some,
        wrong,
        fc.constantFrom("sub", "email"),
        async (right, bad, key) => {
          const told = { sub: right, email: right, [key]: bad };
          expect(Option.isNone(await readPerson(answerOf(told)))).toBe(true);
        },
      ),
    );
  });
});
