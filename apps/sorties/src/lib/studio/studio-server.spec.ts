// @vitest-environment node
import {
  AccountsAway,
  NotAllowed,
} from "@shikanime-studio/foundation/access/contract";
import { accounts } from "@shikanime-studio/foundation/auth/tables";
import {
  NoSortie,
  PageFull,
  SortiesAway,
} from "@shikanime-studio/links-sdk/contract";
import { SortieLinks } from "@shikanime-studio/links-sdk/sorties";
import { AppAway, askApp } from "@shikanime-studio/sdk/ask";
import { NotAuthorized } from "@shikanime-studio/sdk/not-authorized";
import {
  CurrentUser,
  NotSignedIn,
  SignedIn,
} from "@shikanime-studio/sdk/session";
import { drizzle } from "drizzle-orm/sqlite-proxy";
import { Effect, Layer, Result } from "effect";
import { FetchHttpClient } from "effect/http";
import * as fc from "fast-check";
import { describe, expect, it } from "vitest";
import { LinksSilent, SortiesAccess, studioPath, StudioRpcs } from "./contract";
import { answerStudio } from "./studio-server";

type Links = (typeof SortieLinks)["Service"];
type Permission = "given" | "never" | "taken back" | "unanswered";

const user = { id: "me", name: "Me", email: "me@example.com", image: null };
const where = {
  url: `https://sorties.test${studioPath}`,
  within: "5 seconds",
} as const;

const tokenOf = (permission: Permission) => {
  if (permission === "unanswered") return Promise.reject(new Error("Away"));
  return permission === "taken back"
    ? Promise.reject(Object.assign(new Error("Gone"), { statusCode: 400 }))
    : Promise.resolve({ accessToken: "a token" });
};

/** What a page of Sorties hears back, with Links as it is given. */
function studio({
  isIn = true,
  permission = "given" as Permission,
  links = {} as Partial<Links>,
} = {}) {
  const hear = <A, E>(call: Effect.Effect<A, E>) =>
    call.pipe(
      Effect.provideService(FetchHttpClient.Fetch, (input, init) =>
        answerStudio(new Request(input, init), {
          identity: Layer.succeed(SignedIn, (answer) =>
            isIn
              ? Effect.provideService(answer, CurrentUser, user)
              : Effect.fail(new NotSignedIn()),
          ),
          auth: () => ({
            api: { getAccessToken: () => tokenOf(permission) },
          }),
          db: () =>
            drizzle(() =>
              Promise.resolve({
                rows: permission === "never" ? [] : [["row", "person"]],
              }),
            ),
          accounts,
          links: Layer.succeed(SortieLinks, {
            isShown: () => Effect.die("Nobody asked for this"),
            show: () => Effect.die("Nobody asked for this"),
            ...links,
          }),
        }),
      ),
      Effect.result,
      Effect.runPromise,
    );
  return {
    check: (access: SortiesAccess) =>
      hear(askApp(StudioRpcs, where, (app) => app.check({ access }))),
    isOnLinks: (token: string) =>
      hear(askApp(StudioRpcs, where, (app) => app.isOnLinks({ token }))),
    showOnLinks: (token: string) =>
      hear(askApp(StudioRpcs, where, (app) => app.showOnLinks({ token }))),
  };
}

const tokens = fc.stringMatching(/^[a-f0-9]{24}$/);
const few = { numRuns: 20 };

describe("what Sorties may do in the apps around it", () => {
  it("is what they allowed in Accounts", () =>
    fc.assert(
      fc.asyncProperty(
        fc.constantFrom(...SortiesAccess.literals),
        fc.boolean(),
        fc.constantFrom<Permission>(
          ...(["given", "never", "taken back", "unanswered"] as const),
        ),
        async (access, isIn, permission) => {
          const answers = {
            given: Result.succeed(undefined),
            never: Result.fail(new NotAllowed()),
            "taken back": Result.fail(new NotAllowed()),
            unanswered: Result.fail(new AccountsAway()),
          };
          expect(await studio({ isIn, permission }).check(access)).toEqual(
            isIn ? answers[permission] : Result.fail(new NotSignedIn()),
          );
        },
      ),
      few,
    ));

  it("asks Links with their token, and says what it said", () =>
    fc.assert(
      fc.asyncProperty(tokens, fc.boolean(), async (sortie, isThere) => {
        const asked: unknown[] = [];
        const { isOnLinks, showOnLinks } = studio({
          links: {
            isShown: (what) =>
              Effect.sync(() => {
                asked.push(what);
                return isThere;
              }),
            show: (what) => Effect.sync(() => void asked.push(what)),
          },
        });
        expect(await isOnLinks(sortie)).toEqual(Result.succeed(isThere));
        expect(await showOnLinks(sortie)).toEqual(Result.succeed(undefined));
        const call = { token: "a token", sortie };
        expect(asked).toEqual([call, call]);
      }),
      few,
    ));

  it("tells what Links refused in words that help", async () => {
    const full = new PageFull({ most: 3 });
    const silent = new LinksSilent();
    const cases = [
      [new NotAuthorized(), new NotAllowed()],
      [new AppAway({ cause: "for the test" }), silent],
      [new NoSortie(), silent],
      [new SortiesAway(), silent],
      [full, full],
    ] as const;
    for (const [said, heard] of cases) {
      const { showOnLinks } = studio({
        links: { show: () => Effect.fail(said) },
      });
      expect(await showOnLinks("0".repeat(24))).toEqual(Result.fail(heard));
    }
  });
});
