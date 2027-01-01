// @vitest-environment node
import type { ProfileType } from "@shikanime-studio/foundation/auth/person";
import type { Caller } from "@shikanime-studio/sdk/caller";
import type { Invitation } from "@shikanime-studio/sorties-sdk/invitation";
import { NoSortie, PageFull } from "@shikanime-studio/links-sdk/contract";
import * as SortieLinks from "@shikanime-studio/links-sdk/sorties";
import { NotAuthorized } from "@shikanime-studio/sdk/not-authorized";
import { Duration, Effect, Result } from "effect";
import { FetchHttpClient } from "effect/http";
import * as fc from "fast-check";
import { describe, expect, it } from "vitest";
import {
  inAccounts,
  linkOf,
  linksWith,
  SortiesSite,
} from "../../testings/around";
import { addLink, listLinks } from "./links";
import { answerSortieLinks } from "./sorties-server";

const few = { numRuns: 20 };
const tokens = fc.stringMatching(/^[a-f0-9]{24}$/);
const now = new Date(0);
const sortieKnownFor = Duration.minutes(5);

const sortieOf = (token: string): Invitation => ({
  ...{ token, title: "Picnic", startsLocal: null },
  ...{ timezone: "Europe/Paris", overAt: null },
});

const profileOf = (subject: string): ProfileType => ({
  ...{ sub: subject, name: subject, email: `${subject}@example.com` },
  email_verified: true,
});

/** Links with Ann in it, which Sorties asks for `who` of Accounts. */
async function studio({
  sorties = [] as readonly string[],
  mostLinks = 50,
  profile = profileOf as (subject: string) => ProfileType | null,
} = {}) {
  const { run, world } = await linksWith(["ann"], {
    handles: {},
    sorties: sorties.map(sortieOf),
  });
  const ask = <A, E>(
    who: string | null,
    use: (
      links: (typeof SortieLinks.SortieLinks)["Service"],
    ) => Effect.Effect<A, E>,
  ) =>
    Effect.flatMap(SortieLinks.SortieLinks, use).pipe(
      Effect.provide(SortieLinks.layer({ site: "https://links.test" })),
      Effect.provideService(FetchHttpClient.Fetch, (input, init) =>
        answerSortieLinks(new Request(input, init), {
          callerOf: () =>
            Effect.succeed<Caller | null>(
              who === null
                ? null
                : { app: "sorties", subject: who, token: "token" },
            ),
          profileOf: ({ subject }) => Promise.resolve(profile(subject)),
          services: world,
          policy: { mostLinks },
          site: SortiesSite,
        }),
      ),
      Effect.result,
      Effect.runPromise,
    );
  return {
    run,
    show: (who: string | null, sortie: string) =>
      ask(who, (links) => links.show({ token: "token", sortie })),
    isShown: (who: string | null, sortie: string) =>
      ask(who, (links) => links.isShown({ token: "token", sortie })),
    annsLinks: () => run(listLinks("ann", { now, sortieKnownFor })),
  };
}

const done = Result.succeed(undefined);
const ann = inAccounts("ann");

describe("a sortie that another app shows on someone's page", () => {
  it("stands there once, with its title, however often it is sent", () =>
    fc.assert(
      fc.asyncProperty(
        tokens,
        fc.integer({ min: 1, max: 3 }),
        async (token, times) => {
          const { annsLinks, isShown, show } = await studio({
            sorties: [token],
          });
          expect(await isShown(ann, token)).toEqual(Result.succeed(false));
          for (let sent = 0; sent < times; sent++) {
            expect(await show(ann, token)).toEqual(done);
          }
          expect(await isShown(ann, token)).toEqual(Result.succeed(true));
          expect(await annsLinks()).toMatchObject([
            { name: "Picnic", url: linkOf(token) },
          ]);
        },
      ),
      few,
    ));

  it("waits for someone who never came to Links", () =>
    fc.assert(
      fc.asyncProperty(tokens, async (token) => {
        const { annsLinks, isShown, show } = await studio({
          sorties: [token],
        });
        expect(await show("new", token)).toEqual(done);
        expect(await isShown("new", token)).toEqual(Result.succeed(true));
        expect(await isShown(ann, token)).toEqual(Result.succeed(false));
        expect(await annsLinks()).toEqual([]);
      }),
      few,
    ));

  it("is refused without a permission, or a person", async () => {
    const token = "0".repeat(24);
    const { isShown, show } = await studio({
      sorties: [token],
      profile: () => null,
    });
    const refused = Result.fail(new NotAuthorized());
    for (const who of [null, "unknown"]) {
      expect(await show(who, token)).toEqual(refused);
      expect(await isShown(who, token)).toEqual(refused);
    }
  });

  it("has to be one, and to have room", () =>
    fc.assert(
      fc.asyncProperty(tokens, async (token) => {
        const none = await studio();
        expect(await none.show(ann, token)).toEqual(
          Result.fail(new NoSortie()),
        );
        const full = await studio({ sorties: [token], mostLinks: 1 });
        const written = { url: "https://example.com/", name: "" };
        await full.run(
          addLink("ann", written, { now, site: SortiesSite, mostLinks: 1 }),
        );
        expect(await full.show(ann, token)).toEqual(
          Result.fail(new PageFull({ most: 1 })),
        );
      }),
      few,
    ));
});
