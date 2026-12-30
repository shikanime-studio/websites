// @vitest-environment node
import type { SortieStatus } from "../../schema";
import {
  AlreadyAnswered,
  SortieNotFound,
  Status,
  Unfit,
} from "@shikanime-studio/sorties-sdk/contract";
import * as fc from "fast-check";
import { describe, expect, it } from "vitest";
import { catalogs } from "../../i18n/messages";
import { changeStatus, getSortie, setShoot } from "./one-sortie";
import { planned, refusalIn } from "./sortie-fixture";

const words = catalogs.en;
const people = fc.constantFrom("owner", "client", "guest", "stranger");
const statuses = fc.constantFrom<SortieStatus>(...Status.literals);
const word = fc.stringMatching(/^[a-z]{1,8}$/);

describe("the answer to a request", () => {
  it("is given once, and counts when it is sent twice", async () => {
    await fc.assert(
      fc.asyncProperty(statuses, statuses, async (before, status) => {
        const { kept, run, told } = await planned({ status: before });
        const exit = await run(changeStatus("owner", { id: "1", status }));
        const isAnswer = before === "requested" && status === "accepted";
        expect(refusalIn(exit)).toEqual(
          isAnswer || before === status ? null : new AlreadyAnswered(),
        );
        expect((await kept())?.status).toBe(isAnswer ? status : before);
        expect(told).toEqual(
          isAnswer ? [`client: ${words["notif.sortie_accepted"]}`] : [],
        );
      }),
      { numRuns: 25 },
    );
  });
});

describe("a sortie", () => {
  it("is not there for who is not on it", async () => {
    const { run } = await planned();
    await fc.assert(
      fc.asyncProperty(people, async (id) => {
        expect(refusalIn(await run(getSortie(id, "1")))).toEqual(
          id === "stranger" ? new SortieNotFound() : null,
        );
      }),
      { numRuns: 12 },
    );
  });

  it("shows whom the two owners put on set, and nobody else's", async () => {
    const { run } = await planned();
    await fc.assert(
      fc.asyncProperty(people, word, word, async (id, name, series) => {
        const exit = await run(
          setShoot(id, {
            sortieId: "1",
            characters: [{ name, series }],
            cast: [],
          }),
        );
        const isOwn = id === "owner" || id === "client";
        expect(refusalIn(exit)).toEqual(isOwn ? null : new SortieNotFound());
        const seen = await run(getSortie("guest", "1"));
        if (seen._tag === "Failure") throw new Error("Not there");
        if (isOwn) {
          expect(seen.value.characters).toMatchObject([{ name, series }]);
        }
        expect(seen.value.invites).toEqual([]);
      }),
      { numRuns: 20 },
    );
  });

  it("takes names of a length that fits the page", async () => {
    const { run } = await planned();
    const cast = [{ role: "assistant" as const, name: "x".repeat(81) }];
    expect(
      refusalIn(
        await run(setShoot("owner", { sortieId: "1", characters: [], cast })),
      ),
    ).toEqual(new Unfit({ field: "names" }));
  });

  it("without photographs has nobody on set", async () => {
    const { run } = await planned({ kind: "outing" });
    expect(
      refusalIn(
        await run(
          setShoot("owner", { sortieId: "1", characters: [], cast: [] }),
        ),
      ),
    ).toEqual(new SortieNotFound());
  });
});
