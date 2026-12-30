import {
  NoPhotographer,
  NotTakingRequests,
  SortieNotFound,
} from "@shikanime-studio/sorties-sdk/contract";
// @vitest-environment node
import { Exit } from "effect";
import * as fc from "fast-check";
import { describe, expect, it } from "vitest";
import { catalogs } from "../../i18n/messages";
import * as schema from "../../schema";
import { createSortie } from "./new-sortie";
import { changeStatus } from "./one-sortie";
import { emailOf, personOf, refusalIn, studio, TOKEN } from "./sortie-fixture";

const words = catalogs.en;
const word = fc.stringMatching(/^[a-z]{2,8}$/);
const kinds = fc.constantFrom("shoot" as const, "outing" as const);
const policies = fc.constantFrom("open" as const, "closed" as const);
const asked = {
  kind: "shoot" as const,
  title: "Autumn portraits",
  description: "",
  locationName: "",
  locationAddress: "",
  timezone: "Europe/Paris",
  guests: [],
};

/** A photographer with a page. */
async function withPage(handle: string, requestPolicy: "open" | "closed") {
  const made = await studio();
  await made.db
    .insert(schema.photographerProfiles)
    .values({ userId: "owner", handle, requestPolicy });
  return made;
}

describe("a new sortie", () => {
  it("is one, however often it is sent", async () => {
    await fc.assert(
      fc.asyncProperty(
        kinds,
        word,
        fc.integer({ min: 1, max: 3 }),
        async (kind, title, times) => {
          const { db, run } = await studio();
          const input = { ...asked, kind, title, shareToken: TOKEN };
          for (let time = 0; time < times; time += 1) {
            const exit = await run(createSortie(personOf("client"), input));
            expect(Exit.isSuccess(exit)).toBe(true);
          }
          expect(await db.select().from(schema.sorties)).toMatchObject([
            { kind, title, ledBy: "client", status: "accepted" },
          ]);
        },
      ),
      { numRuns: 15 },
    );
  });

  it("asks a photographer who takes requests, and tells them", async () => {
    await fc.assert(
      fc.asyncProperty(word, policies, async (handle, policy) => {
        const { db, run, told } = await withPage(handle, policy);
        const exit = await run(
          createSortie(personOf("client"), {
            ...asked,
            photographerHandle: handle,
          }),
        );
        const isOpen = policy === "open";
        expect(refusalIn(exit)).toEqual(
          isOpen ? null : new NotTakingRequests(),
        );
        expect(told).toEqual(
          isOpen ? [`owner: ${words["notif.sortie_requested"]}`] : [],
        );
        const kept = await db.select().from(schema.sorties);
        expect(kept.map(({ ledBy, status }) => [ledBy, status])).toEqual(
          isOpen ? [["owner", "requested"]] : [],
        );
      }),
      { numRuns: 15 },
    );
  });

  it("says how nobody was found", async () => {
    const { db, run } = await studio();
    await fc.assert(
      fc.asyncProperty(word, async (name) => {
        const by = async (whom: {
          photographerHandle?: string;
          photographerEmail?: string;
        }) =>
          refusalIn(
            await run(createSortie(personOf("client"), { ...asked, ...whom })),
          );
        expect(await by({ photographerHandle: name })).toEqual(
          new NoPhotographer({ asked: "handle" }),
        );
        expect(await by({ photographerEmail: emailOf(`${name}x`) })).toEqual(
          new NoPhotographer({ asked: "email" }),
        );
      }),
      { numRuns: 15 },
    );
    expect(await db.select().from(schema.sorties)).toEqual([]);
  });
});

it("is accepted only by whom it was asked of", async () => {
  const { db, run, told } = await withPage("mika", "open");
  await run(
    createSortie(personOf("client"), { ...asked, photographerHandle: "mika" }),
  );
  const [sortie] = await db.select().from(schema.sorties);
  const answer = { id: sortie?.id ?? "", status: "accepted" as const };
  for (const id of ["client", "guest", "stranger"]) {
    expect(refusalIn(await run(changeStatus(id, answer)))).toEqual(
      new SortieNotFound(),
    );
  }
  expect(refusalIn(await run(changeStatus("owner", answer)))).toBeNull();
  expect(told).toEqual([
    `owner: ${words["notif.sortie_requested"]}`,
    `client: ${words["notif.sortie_accepted"]}`,
  ]);
});
