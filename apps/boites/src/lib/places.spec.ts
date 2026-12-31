import type { Places } from "@shikanime-studio/boites-sdk/contract";
import type { Platform } from "../testings/platform";
import type { Storage } from "./storage";
import { Unavailable } from "@shikanime-studio/vfs";
import { Effect } from "effect";
import * as fc from "fast-check";
import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";
import { memoryStorage } from "../testings/memory-storage";
import { startPlatform } from "../testings/platform";
import { apiOf, provideServer } from "../testings/service";
import { newPerson, storeOf } from "../testings/stores";
import { findGoogle, GoogleScope } from "./google/google-account";

vi.setConfig({ testTimeout: 60_000 });

let platform: Platform;
beforeAll(async () => {
  platform = await startPlatform();
}, 60_000);
afterAll(() => platform.dispose());

/** Whether Google still lets us in. */
type Permission = "holds" | "gone";

/** The page of Boites, as this person sees it. */
const onPage =
  (
    person: string,
    {
      google = "offered",
      permission = "holds",
    }: { google?: "offered" | "unavailable"; permission?: Permission } = {},
  ) =>
  <A, E>(ask: (api: Api) => Effect.Effect<A, E>, app = "boites") => {
    const own: Storage = {
      ...memoryStorage(),
      room:
        permission === "holds"
          ? Effect.succeed({ used: 0, quota: null })
          : Effect.fail(new Unavailable({ message: "No permission" })),
    };
    const { storages, ...store } = storeOf(platform);
    const ownOf = (asked: string) =>
      Effect.map(findGoogle(store, asked), (found) => found && own);
    return Effect.runPromise(
      provideServer(platform, { storages: { ...storages, google, ownOf } })(
        Effect.flatMap(apiOf(person, app), ask),
      ),
    );
  };
type Api = Effect.Success<ReturnType<typeof apiOf>>;

/** What Better Auth writes down once someone signed in, and linked Google. */
async function signIn(person: string, scope: string | null) {
  const { DB } = platform.env;
  const user = `user-${person}`;
  const link = DB.prepare(
    `insert into account
       (id, account_id, provider_id, user_id, scope, created_at, updated_at)
     values (?, ?, ?, ?, ?, 0, 0)`,
  );
  await DB.batch([
    DB.prepare(
      `insert into user
         (id, name, email, email_verified, created_at, updated_at)
       values (?, 'Someone', ?, 1, 0, 0)`,
    ).bind(user, `${user}@example.com`),
    link.bind(`a-${person}`, person, "accounts", user, "openid"),
    ...(scope === null
      ? []
      : [link.bind(`g-${person}`, `g-${person}`, "google", user, scope)]),
  ]);
}

/** All that Google may say was allowed, with the files or without. */
const separator = fc.constantFrom(" ", ",");
const others = fc.constantFrom("openid", "email", `${GoogleScope}.readonly`);
const scopes = (isAllowed: boolean) =>
  fc
    .tuple(fc.subarray(["openid", "email"]), others, separator)
    .map(([some, other, by]) =>
      [...some, ...(isAllowed ? [GoogleScope] : []), other].join(by),
    );

describe("where someone's files can go", () => {
  it("is what they have, as far as it lets us in", async () => {
    await fc.assert(
      fc.asyncProperty(
        fc.constantFrom("none", "some" as const),
        fc.constantFrom("holds", "gone" as const),
        fc.option(
          fc.boolean().chain((isAllowed) =>
            fc.record({
              isAllowed: fc.constant(isAllowed),
              scope: scopes(isAllowed),
            }),
          ),
        ),
        async (room, permission, linked) => {
          const person = await newPerson(platform, room);
          await signIn(person, linked?.scope ?? null);
          const expected: Places = {
            google: !linked?.isAllowed
              ? "none"
              : permission === "holds"
                ? "connected"
                : "lost",
            studio: room === "some" ? "room" : "none",
            chosen: "studio",
          };
          const ask = onPage(person, { permission });
          expect(await ask((api) => api.places())).toEqual(expected);

          // They can choose what they have, and nothing else.
          for (const [storage, isTheirs] of [
            ["google", linked?.isAllowed ?? false],
            ["studio", room === "some"],
          ] as const) {
            const chosen = ask((api) => api.choosePlace({ storage }));
            if (!isTheirs) {
              await expect(chosen).rejects.toMatchObject({ _tag: "Denied" });
              continue;
            }
            await chosen;
            expect(await ask((api) => api.places())).toMatchObject({
              chosen: storage,
            });
            // Only Google can say how much room there is in it.
            if (storage === "google" && permission === "gone") continue;
            const box = await ask((api) => api.box({ box: "drive" }));
            expect(box.storage).toBe(storage);
          }
        },
      ),
      { numRuns: 20 },
    );
  });

  it("has no Google where nobody can connect one", async () => {
    const person = await newPerson(platform);
    await signIn(person, GoogleScope);
    const ask = onPage(person, { google: "unavailable" });
    expect(await ask((api) => api.places())).toMatchObject({
      google: "unavailable",
    });
  });

  it("is forgotten for who asks, and for nobody else", async () => {
    const people = [await newPerson(platform), await newPerson(platform)];
    for (const person of people) {
      await signIn(person, GoogleScope);
      await onPage(person)((api) => api.choosePlace({ storage: "google" }));
    }
    const [mine = "", theirs = ""] = people;
    await onPage(mine)((api) => api.forgetGoogle());
    expect(await onPage(mine)((api) => api.places())).toEqual({
      google: "none",
      studio: "room",
      chosen: "studio",
    });
    expect(await onPage(theirs)((api) => api.places())).toEqual({
      google: "connected",
      studio: "room",
      chosen: "google",
    });
    // They are still signed in, as someone who may keep files.
    expect(
      (await onPage(mine)((api) => api.box({ box: "drive" }))).storage,
    ).toBe("studio");
  });

  it("is no business of the apps", async () => {
    const person = await newPerson(platform);
    await signIn(person, GoogleScope);
    const asked: readonly ((api: Api) => Effect.Effect<unknown, unknown>)[] = [
      (api) => api.places(),
      (api) => api.choosePlace({ storage: "google" }),
      (api) => api.forgetGoogle(),
    ];
    for (const ask of asked) {
      for (const who of [person, ""]) {
        await expect(onPage(who)(ask, "fade")).rejects.toMatchObject({
          _tag: "Denied",
        });
      }
    }
    expect((await onPage(person)((api) => api.places())).google).toBe(
      "connected",
    );
  });
});
