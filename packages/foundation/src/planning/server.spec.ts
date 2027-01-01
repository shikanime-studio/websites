// @vitest-environment node
import type { NewPlan, Planned } from "@shikanime-studio/sorties-sdk/plans";
import { AppAway, askApp } from "@shikanime-studio/sdk/ask";
import { NotAuthorized } from "@shikanime-studio/sdk/not-authorized";
import {
  CurrentUser,
  NotSignedIn,
  SignedIn,
} from "@shikanime-studio/sdk/session";
import { SubjectAway } from "@shikanime-studio/sorties-sdk/contract";
import { LongestTitle, Plans } from "@shikanime-studio/sorties-sdk/plans";
import { drizzle } from "drizzle-orm/sqlite-proxy";
import { Effect, Layer, Result } from "effect";
import { FetchHttpClient } from "effect/http";
import * as fc from "fast-check";
import { describe, expect, it, vi } from "vitest";
import { AccountsAway, NotAllowed } from "../access/contract";
import { accounts } from "../auth/tables";
import { planningPath, PlanningRpcs, SortiesSilent } from "./contract";
import { answerPlanning } from "./server";

type Plan = (typeof Plans)["Service"]["plan"];

interface Who {
  readonly isIn?: boolean;
  /** What Accounts says of the permission. */
  readonly token?: "given" | "never" | "taken back" | "unanswered";
}

const user = { id: "me", name: "Me", email: "me@example.com", image: null };

const asking = ({ isIn = true, token = "given" }: Who) => ({
  identity: Layer.succeed(SignedIn, (call) =>
    isIn
      ? Effect.provideService(call, CurrentUser, user)
      : Effect.fail(new NotSignedIn()),
  ),
  auth: () => ({
    api: {
      getAccessToken: () => {
        if (token === "unanswered") return Promise.reject(new Error("Away"));
        if (token === "taken back")
          return Promise.reject(
            Object.assign(new Error("Gone"), { statusCode: 400 }),
          );
        return Promise.resolve({ accessToken: "a token" });
      },
    },
  }),
  db: () =>
    drizzle(() =>
      Promise.resolve({ rows: token === "never" ? [] : [["row", "person"]] }),
    ),
  accounts,
});

const unasked: Plan = () => Effect.die("Nobody asked for this");

/** What a page of the app hears back. */
const hear = <A, E>(
  call: Effect.Effect<A, E>,
  plan: Plan = unasked,
  who: Who = {},
) =>
  call.pipe(
    Effect.provideService(FetchHttpClient.Fetch, (input, init) =>
      answerPlanning(new Request(input, init), {
        ...asking(who),
        plans: Layer.succeed(Plans, { plan }),
      }),
    ),
    Effect.result,
    Effect.runPromise,
  );

const where = {
  url: `https://app.test${planningPath}`,
  within: "5 seconds",
} as const;
const check = askApp(PlanningRpcs, where, (app) => app.check());
const plan = (sortie: NewPlan) =>
  askApp(PlanningRpcs, where, (app) => app.plan(sortie));

const few = { numRuns: 25 };
const sorties = fc.record({
  token: fc.stringMatching(/^[a-f0-9]{24}$/),
  title: fc
    .string({ minLength: 1, maxLength: LongestTitle })
    .map((title) => title.trim())
    .filter((title) => title !== ""),
  timezone: fc.constantFrom("Europe/Paris", "Asia/Tokyo"),
  about: fc.option(fc.stringMatching(/^[a-z]{1,9}-20\d\d$/)),
});

describe("planning a sortie, by way of the app's server", () => {
  it("passes on what Sorties says, and the permission to it", () =>
    fc.assert(
      fc.asyncProperty(sorties, async (sortie) => {
        const planned: Planned = {
          ...{ title: sortie.title, token: sortie.token, peopleCount: 1 },
          ...{ path: `/s/${sortie.token}`, startsLocal: null, place: null },
        };
        const asked = vi.fn<Plan>(() => Effect.succeed(planned));
        expect(Result.isSuccess(await hear(check))).toBe(true);
        expect(await hear(plan(sortie), asked)).toEqual(
          Result.succeed(planned),
        );
        expect(asked).toHaveBeenCalledExactlyOnceWith({
          token: "a token",
          sortie,
        });
      }),
      few,
    ));

  it.each([
    [{ isIn: false }, new NotSignedIn()],
    [{ token: "never" }, new NotAllowed()],
    [{ token: "taken back" }, new NotAllowed()],
    [{ token: "unanswered" }, new AccountsAway()],
  ] as const)("asks nobody for %j", (who, error) =>
    fc.assert(
      fc.asyncProperty(sorties, async (sortie) => {
        const refused = Result.fail(error);
        expect(await hear(check, unasked, who)).toEqual(refused);
        expect(await hear(plan(sortie), unasked, who)).toEqual(refused);
      }),
      few,
    ),
  );

  it("says why there is no sortie", () =>
    fc.assert(
      fc.asyncProperty(
        sorties,
        fc.constantFrom(
          [new NotAuthorized(), new NotAllowed()] as const,
          [new AppAway({ cause: "x" }), new SortiesSilent()] as const,
          [
            new SubjectAway({ app: "reiya" }),
            new SubjectAway({ app: "reiya" }),
          ] as const,
        ),
        async (sortie, [failure, heard]) => {
          expect(await hear(plan(sortie), () => Effect.fail(failure))).toEqual(
            Result.fail(heard),
          );
        },
      ),
      few,
    ));
});
