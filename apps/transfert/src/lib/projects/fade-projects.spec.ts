import type { Known } from "./project-folders";
import {
  ProjectAccess,
  ProjectCaller,
  ProjectRpcs,
} from "@shikanime-studio/fade-sdk/projects";
import { NotAuthorized } from "@shikanime-studio/sdk/not-authorized";
import { answerRpc } from "@shikanime-studio/sdk/rpc-server";
import { Clock, Effect, Layer } from "effect";
import { FetchHttpClient } from "effect/http";
import * as fc from "fast-check";
import { describe, expect, it } from "vitest";
import { KeptMillis, projectsFrom } from "./fade-projects";

/** Fade, whose answers the tests change, and a clock that they move. */
function setUp() {
  const state = {
    now: 0,
    /** How Fade is: well, refusing them, or answering only this status. */
    status: 200,
    name: "First",
    isAllowed: true,
  };
  const kept = new Map<string, Known>();
  const projectsOf = projectsFrom({
    fadeSite: "https://fade.test",
    kept,
    tokenOf: (userId) =>
      Promise.resolve(state.isAllowed ? `token-of-${userId}` : null),
  });
  const send: typeof fetch = (input, init) => {
    const request = new Request(input, init);
    expect(request.url).toMatch(/^https:\/\/fade\.test\/rpc\/projects\/?$/);
    if (state.status !== 200 && state.status !== 401) {
      return Promise.resolve(
        Response.json({ hello: "there" }, { status: state.status }),
      );
    }
    const token = request.headers.get("authorization") ?? "";
    const unasked = () => Effect.die("Transfert does not ask this");
    const handlers = ProjectRpcs.toLayer({
      list: () =>
        Effect.succeed([
          {
            id: "a",
            name: `${state.name} of ${token}`,
            role: "editor" as const,
            owner: { id: "o", name: "O" },
          },
        ]),
      ...{ get: unasked, make: unasked, rename: unasked, remove: unasked },
      ...{ putPerson: unasked, removePerson: unasked, releases: unasked },
    });
    const access = Layer.succeed(ProjectAccess, (answer) =>
      state.status === 401
        ? Effect.fail(new NotAuthorized())
        : Effect.provideService(answer, ProjectCaller, {
            ...{ app: "transfert", subject: "someone", token, can: "read" },
          }),
    );
    return answerRpc(ProjectRpcs, Layer.merge(handlers, access), request);
  };
  const clock: Clock.Clock = {
    currentTimeMillisUnsafe: () => state.now,
    currentTimeMillis: Effect.sync(() => state.now),
    currentTimeNanosUnsafe: () => BigInt(state.now) * 1_000_000n,
    currentTimeNanos: Effect.sync(() => BigInt(state.now) * 1_000_000n),
    monotonicTimeNanosUnsafe: () => BigInt(state.now) * 1_000_000n,
    monotonicTimeNanos: Effect.sync(() => BigInt(state.now) * 1_000_000n),
    sleep: () => Effect.never,
  };
  const ask = (userId: string, isFresh = false) =>
    Effect.runPromise(
      projectsOf(userId, { isFresh }).pipe(
        Effect.map(({ projects }) => projects.map(({ name }) => name)),
        Effect.catch(({ _tag }) => Effect.succeed(_tag)),
        Effect.provideService(Clock.Clock, clock),
        Effect.provideService(FetchHttpClient.Fetch, send),
      ),
    );
  return { state, ask };
}

const person = fc.stringMatching(/^[a-z]{1,8}$/);

describe("what Fade says of someone's projects", () => {
  it("counts for half a minute, and never longer", async () => {
    await fc.assert(
      fc.asyncProperty(
        person,
        fc.integer({ min: 0, max: 3 * KeptMillis }),
        async (id, later) => {
          const { state, ask } = setUp();
          state.now = 1_000_000;
          const first = [`First of Bearer token-of-${id}`];
          expect(await ask(id)).toEqual(first);
          state.name = "Second";
          state.now += later;
          const second = [`Second of Bearer token-of-${id}`];
          expect(await ask(id)).toEqual(later < KeptMillis ? first : second);
          expect(await ask(id, true)).toEqual(second);
        },
      ),
    );
    expect(KeptMillis).toBeLessThan(60_000);
  });

  it("is never told to someone else", async () => {
    await fc.assert(
      fc.asyncProperty(fc.array(person, { minLength: 1 }), async (people) => {
        const { ask } = setUp();
        for (const id of people) {
          expect(await ask(id)).toEqual([`First of Bearer token-of-${id}`]);
        }
      }),
    );
  });

  it("is forgotten once Fade refuses, or does not answer", async () => {
    await fc.assert(
      fc.asyncProperty(
        person,
        fc.constantFrom(401, 404, 500, 503, 200.5),
        async (id, status) => {
          const { state, ask } = setUp();
          await ask(id);
          state.status = Math.floor(status) === 200 ? 418 : status;
          const refused = status === 401 ? "NotConnected" : "Unavailable";
          expect(await ask(id, true)).toBe(refused);
          expect(await ask(id)).toBe(refused);
          state.isAllowed = false;
          expect(await ask(id)).toBe("NotConnected");
        },
      ),
    );
  });
});
