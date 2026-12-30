import * as Copies from "@shikanime-studio/sdk/copies";
import { Effect } from "effect";
import { KeyValueStore, layerMemory } from "effect/persistence/KeyValueStore";
import * as fc from "fast-check";
import { afterEach, describe, expect, it, vi } from "vitest";
import { signInFailedPage } from "../failure-code";
import { returnPath, studioSession } from "./studio-session";

const user = { id: "a", name: "A", email: "a@example.com" };

/** A Better Auth client whose every answer has this `error`, or never comes. */
function clientWith(answer: "fine" | "refused" | "unreachable") {
  const reply = <A>(data: A) =>
    answer === "unreachable"
      ? Promise.reject(new Error("Offline"))
      : Promise.resolve(
          answer === "refused"
            ? { data: null, error: { message: "No" } }
            : { data, error: null },
        );
  return {
    getSession: () => reply({ user }),
    signIn: { social: vi.fn(() => reply({})) },
    signOut: () => reply({}),
  };
}

const refusing = { signOut: clientWith("refused").signOut };

const troubles = fc.constantFrom("refused" as const, "unreachable" as const);

afterEach(() => {
  vi.unstubAllGlobals();
});

describe("the session of an app", () => {
  it("is someone's only when the server says so", async () => {
    expect(await studioSession(clientWith("fine")).isSignedIn()).toBe(true);
    await fc.assert(
      fc.asyncProperty(troubles, async (trouble) => {
        const session = studioSession(clientWith(trouble));
        expect(await session.isSignedIn()).toBe(false);
      }),
    );
  });

  it("fails to begin or to end when the server refuses or is away", async () => {
    await fc.assert(
      fc.asyncProperty(troubles, async (trouble) => {
        const forget = vi.fn();
        const session = studioSession(clientWith(trouble), { forget });
        const failures = await Promise.all([
          Effect.runPromise(Effect.flip(session.signIn("/"))),
          Effect.runPromise(Effect.flip(session.signOut)),
        ]);
        // What the server said is kept, for the page to show.
        const answer = trouble === "refused" ? { message: "No" } : null;
        expect(failures.map((failure) => failure.answer)).toEqual([
          answer,
          answer,
        ]);
        // They are still signed in, so nothing of theirs is lost.
        expect(forget).not.toHaveBeenCalled();
      }),
    );
  });

  it("leaves nothing behind once it ends", async () => {
    const steps: string[] = [];
    vi.stubGlobal("window", {
      location: { assign: (to: string) => steps.push(to) },
    });
    const session = studioSession(clientWith("fine"), {
      forget: () => steps.push("forget"),
    });
    await Effect.runPromise(session.signOut);
    expect(steps).toEqual(["forget", "/"]);
  });
});

describe("what someone changed and did not send", () => {
  it("is counted, and erased only once they are out", async () => {
    vi.stubGlobal("window", { location: { assign: () => {} } });
    await fc.assert(
      fc.asyncProperty(fc.nat(), fc.boolean(), async (count, isOut) => {
        const left = new Map([[user.id, count]]);
        const session = await Effect.runPromise(
          Effect.map(KeyValueStore, (store) =>
            studioSession(
              { ...clientWith("fine"), ...(isOut ? {} : refusing) },
              {
                copies: Copies.make(Effect.succeed(store)),
                changesOf: (owner) => ({
                  count: Effect.sync(() => left.get(owner) ?? 0),
                  forget: Effect.sync(() => {
                    left.delete(owner);
                  }),
                }),
              },
            ),
          ).pipe(Effect.provide(layerMemory)),
        );
        expect(await Effect.runPromise(session.whoAsks)).toBe(user.id);
        expect(await Effect.runPromise(session.unsent)).toBe(count);
        await Effect.runPromise(Effect.ignore(session.signOut));
        expect(left.has(user.id)).toBe(!isOut);
      }),
    );
  });
});

describe("signing in behind the page", () => {
  const startedWith = (data: unknown) => {
    const signIn = {
      social: vi.fn(() => Promise.resolve({ data, error: null })),
    };
    const client = { ...clientWith("fine"), signIn };
    return { client, session: studioSession(client) };
  };

  it("gives the address of Accounts without going there", async () => {
    await fc.assert(
      fc.asyncProperty(fc.webUrl(), async (url) => {
        const { client, session } = startedWith({ url, redirect: false });
        expect(await Effect.runPromise(session.quietSignIn)).toBe(url);
        expect(client.signIn.social).toHaveBeenCalledWith(
          expect.objectContaining({ disableRedirect: true }),
        );
      }),
    );
  });

  it("fails when there is no address", async () => {
    const failures = await Promise.all([
      Effect.runPromise(Effect.flip(startedWith(null).session.quietSignIn)),
      Effect.runPromise(
        Effect.flip(studioSession(clientWith("refused")).quietSignIn),
      ),
    ]);
    expect(failures.map(({ answer }) => answer)).toEqual([
      null,
      { message: "No" },
    ]);
  });
});

describe("the way back after signing in", () => {
  const site = "https://reiya.shikanime.studio";

  it("never leads to another site", async () => {
    const parts = fc
      .array(fc.constantFrom("/", "\\", "a", ".", ":", "%2f", "@", "?"))
      .map((some) => some.join(""));
    await fc.assert(
      fc.property(parts, parts, (pathname, search) => {
        const back = returnPath({ pathname, search });
        expect(new URL(back, site).origin).toBe(site);
        expect(back).not.toContain("\\");
      }),
    );
  });

  it("is the page they were on, with what it was asked", async () => {
    const steps = fc.array(fc.stringMatching(/^[\w-]{1,8}$/));
    const asked = fc.dictionary(fc.string({ minLength: 1 }), fc.string());
    await fc.assert(
      fc.property(steps, asked, (path, query) => {
        const here = new URL(`/${path.join("/")}`, site);
        here.search = new URLSearchParams(query).toString();
        expect(new URL(returnPath(here), site).href).toBe(here.href);
      }),
    );
  });

  it("is never the page that says it failed", async () => {
    await fc.assert(
      fc.property(fc.string(), (error) => {
        const search = `?${new URLSearchParams({ error }).toString()}`;
        expect(returnPath({ pathname: signInFailedPage, search })).toBe("/");
      }),
    );
  });
});
