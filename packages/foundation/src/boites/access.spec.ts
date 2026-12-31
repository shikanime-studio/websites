import type { Access } from "./contract";
import { answerRpc } from "@shikanime-studio/sdk/rpc-server";
import {
  CurrentUser,
  NotSignedIn,
  SignedIn,
} from "@shikanime-studio/sdk/session";
import { Effect, Exit, Layer } from "effect";
import * as fc from "fast-check";
import { afterEach, describe, expect, it, vi } from "vitest";
import { AccountsAway, NotAllowed } from "../access/contract";
import {
  boitesAccess,
  boitesPerson,
  boitesToken,
  forgetBoitesAccess,
} from "./access";
import { BoitesAccessRpcs } from "./contract";

const user = { id: "me", name: "Me", email: "me@example.com", image: null };
type Answer = Access | "NotAllowed" | "NotSignedIn" | "AccountsAway";

/** Effect looks for `fetch` once, so it stays the same one. */
let serving: (request: Request) => Promise<Response>;
vi.stubGlobal("fetch", (input: string | URL, init?: RequestInit) =>
  serving(new Request(new URL(input, "https://app.test"), init)),
);

/** The app's server, with this answer. */
function serve(answer: Answer) {
  const asked = vi.fn();
  const handlers = Layer.merge(
    BoitesAccessRpcs.toLayer({
      access: () => {
        asked();
        if (typeof answer === "object") return Effect.succeed(answer);
        return Effect.fail(
          answer === "AccountsAway" ? new AccountsAway() : new NotAllowed(),
        );
      },
    }),
    Layer.succeed(SignedIn, (call) =>
      answer === "NotSignedIn"
        ? Effect.fail(new NotSignedIn())
        : Effect.provideService(call, CurrentUser, user),
    ),
  );
  serving = (request) => answerRpc(BoitesAccessRpcs, handlers, request);
  return asked;
}

const access = (lasts: fc.Arbitrary<number>) =>
  fc.record({
    token: fc.stringMatching(/^[\w.-]{1,40}$/),
    person: fc.uuid(),
    lasts,
  });
const minutes = 60_000;

afterEach(() => {
  Effect.runSync(forgetBoitesAccess);
});

describe("the access to Boites", () => {
  it("is asked for once by all who need it, and again when it is old", () =>
    fc.assert(
      fc.asyncProperty(
        fc.oneof(
          access(fc.integer({ min: minutes, max: 10 * minutes })),
          access(fc.integer({ min: -minutes, max: 0 })),
        ),
        fc.integer({ min: 2, max: 5 }),
        async (given, count) => {
          Effect.runSync(forgetBoitesAccess);
          const asked = serve(given);
          const all = await Effect.runPromise(
            Effect.all(
              Array.from<typeof boitesToken>({ length: count }).fill(
                boitesToken,
              ),
              { concurrency: "unbounded" },
            ),
          );
          expect(all).toEqual(all.map(() => given.token));
          expect(asked).toHaveBeenCalledTimes(given.lasts > 0 ? 1 : count);
          expect(await Effect.runPromise(boitesPerson)).toBe(given.person);
        },
      ),
      { numRuns: 30 },
    ));

  it("tells who gave none from a server that does not answer", () =>
    fc.assert(
      fc.asyncProperty(
        fc.constantFrom("NotAllowed", "NotSignedIn", "AccountsAway"),
        async (answer) => {
          Effect.runSync(forgetBoitesAccess);
          serve(answer);
          const isAway = answer === "AccountsAway";
          const token = await Effect.runPromiseExit(boitesToken);
          expect(Exit.isSuccess(token) ? token.value : "died").toBe(
            isAway ? "died" : null,
          );
          const person = await Effect.runPromise(Effect.flip(boitesPerson));
          expect(person._tag).toBe(isAway ? "Unavailable" : "Denied");
          const failed = await Effect.runPromise(Effect.flip(boitesAccess));
          expect(failed._tag).toBe(answer);
        },
      ),
      { numRuns: 12 },
    ));
});
