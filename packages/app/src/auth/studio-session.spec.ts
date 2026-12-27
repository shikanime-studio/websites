import { Effect } from "effect";
import * as fc from "fast-check";
import { afterEach, describe, expect, it, vi } from "vitest";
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

describe("the way back after signing in", () => {
  it("never leads to another site", () => {
    const parts = fc.constantFrom("/", "\\", "a", ".", ":", "%2f", "@", "?");
    fc.assert(
      fc.property(fc.array(parts), (path) => {
        const site = "https://reiya.shikanime.studio";
        const back = returnPath(path.join(""));
        expect(new URL(back, site).origin).toBe(site);
      }),
    );
  });

  it("is the page they were on", () => {
    const step = fc.stringMatching(/^[\w-]{1,8}$/);
    fc.assert(
      fc.property(fc.array(step), (steps) => {
        const path = `/${steps.join("/")}`;
        expect(returnPath(path)).toBe(path);
      }),
    );
  });
});
