import {
  InviteOver,
  SortieNotFound,
} from "@shikanime-studio/sorties-sdk/contract";
// @vitest-environment node
import * as fc from "fast-check";
import { describe, expect, it } from "vitest";
import * as schema from "../../schema";
import { createInviteToken } from "../cast";
import {
  createInvite,
  joinByInvite,
  joinByLink,
  revokeInvite,
} from "./joining";
import { personOf, planned, refusalIn, TOKEN } from "./sortie-fixture";

const owners = fc.constantFrom("owner", "client");
const others = fc.constantFrom("guest", "stranger");
const roles = fc.constantFrom("photographer", "cosplayer", "assistant");

describe("an invitation", () => {
  it("gives its role to who uses it, until it is taken back", async () => {
    const { db, run } = await planned();
    await fc.assert(
      fc.asyncProperty(owners, others, roles, async (from, to, role) => {
        await db.delete(schema.sortieCast);
        const made = await run(createInvite(from, { sortieId: "1", role }));
        if (made._tag === "Failure") throw new Error("No invitation");
        const { id: inviteId, token: inviteToken } = made.value;
        const use = joinByInvite(personOf(to), {
          shareToken: TOKEN,
          inviteToken,
        });
        expect(refusalIn(await run(use))).toBeNull();
        expect(await db.select().from(schema.sortieCast)).toMatchObject([
          { userId: to, role },
        ]);

        const revoke = { sortieId: "1", inviteId };
        expect(refusalIn(await run(revokeInvite(to, revoke)))).toEqual(
          new SortieNotFound(),
        );
        expect(refusalIn(await run(revokeInvite(from, revoke)))).toBeNull();
        expect(refusalIn(await run(use))).toEqual(new InviteOver());
      }),
      { numRuns: 20 },
    );
  });

  it("is made by the two who own the sortie, and by nobody else", async () => {
    const { db, run } = await planned();
    await fc.assert(
      fc.asyncProperty(others, roles, async (from, role) => {
        expect(
          refusalIn(await run(createInvite(from, { sortieId: "1", role }))),
        ).toEqual(new SortieNotFound());
      }),
      { numRuns: 10 },
    );
    expect(await db.select().from(schema.sortieInvites)).toEqual([]);
  });

  it("that nobody made lets nobody in", async () => {
    const { db, run } = await planned();
    const inviteToken = createInviteToken();
    expect(
      refusalIn(
        await run(
          joinByInvite(personOf("stranger"), {
            shareToken: TOKEN,
            inviteToken,
          }),
        ),
      ),
    ).toEqual(new InviteOver());
    expect(await db.select().from(schema.sortieCast)).toEqual([]);
  });
});

describe("the link of a sortie", () => {
  it("brings someone once, however often they use it", async () => {
    await fc.assert(
      fc.asyncProperty(fc.integer({ min: 1, max: 4 }), async (times) => {
        const { db, run } = await planned();
        for (let time = 0; time < times; time += 1) {
          await run(joinByLink(personOf("stranger"), TOKEN));
        }
        const all = await db.select().from(schema.sortieAttendees);
        expect(all.map(({ userId }) => userId)).toEqual(["guest", "stranger"]);
      }),
      { numRuns: 8 },
    );
  });

  it("that no sortie has says so", async () => {
    const { run } = await planned();
    const other = [...TOKEN].reverse().join("");
    expect(
      refusalIn(await run(joinByLink(personOf("stranger"), other))),
    ).toEqual(new SortieNotFound());
  });
});
