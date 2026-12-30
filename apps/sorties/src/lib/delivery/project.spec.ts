// @vitest-environment node
import type { ProjectRelease } from "@shikanime-studio/sdk/project-releases";
import type { SortieKind } from "../../schema";
import { accessProviderOf } from "@shikanime-studio/sdk/scopes";
import {
  FadeAway,
  NotAllowed,
  NotConnected,
} from "@shikanime-studio/sorties-sdk/contract";
import { Cause, Effect, Exit, Layer } from "effect";
import * as fc from "fast-check";
import { describe, expect, it } from "vitest";
import * as schema from "../../schema";
import { Database } from "../database";
import { openDatabase } from "../database-fixture";
import { listDeliveries } from "./delivery";
import { Fade } from "./fade";
import { listReleases, makeProject } from "./project";

const TOKEN = "0123456789abcdef01234567";
const now = new Date(0);
const dates = { createdAt: now, updatedAt: now };

/** All but the last are on the sortie. The first leads it. */
const people = ["photographer", "client", "guest", "stranger"] as const;
type Name = (typeof people)[number];
const members = people.slice(0, 3);
const kind = fc.constantFrom<SortieKind>("shoot", "outing");
const title = fc.string({ minLength: 1, maxLength: 40 });
const mayMake = (kind: SortieKind, who: Name) =>
  who !== "stranger" && (kind === "outing" || who === "photographer");

const release = fc.record({
  id: fc.stringMatching(/^[a-z0-9]{20}$/),
  number: fc.integer({ min: 1, max: 99 }),
  name: fc.option(fc.string({ maxLength: 20 })),
  photos: fc.integer({ min: 1, max: 50 }),
  expiresAt: fc.integer({ min: 0, max: 4e12 }),
  sentAt: fc.integer({ min: 0, max: 4e12 }),
  sender: fc.record({ id: fc.uuid(), name: fc.string() }),
});

/** Fade as an app sees it. */
class Held {
  readonly projects = new Map<string, { owner: string; name: string }>();
  releases: readonly ProjectRelease[] = [];
  trouble: "away" | "refused" | null = null;

  private readonly check = Effect.suspend(
    (): Effect.Effect<void, NotConnected | FadeAway> =>
      this.trouble === "refused"
        ? Effect.fail(new NotConnected())
        : this.trouble === "away"
          ? Effect.fail(new FadeAway({ cause: "away" }))
          : Effect.void,
  );

  readonly layer = Layer.succeed(Fade, {
    make: ({ userId }, { id, name }) =>
      Effect.map(this.check, () => {
        this.projects.set(id, { owner: userId, name });
      }),
    releases: ({ userId }, project) =>
      Effect.map(this.check, () =>
        this.projects.get(project)?.owner === userId ? this.releases : [],
      ),
  });
}

/** A sortie to which everyone has sent files, as `sent-<name>`. */
async function sortieOf(
  kind: SortieKind,
  title = "Shrine",
  connected: readonly Name[] = people,
) {
  const db = openDatabase();
  for (const id of people) {
    await db.insert(schema.users).values({
      ...{ id, name: id, email: `${id}@example.com`, emailVerified: true },
      ...dates,
    });
    const account = { accountId: `${id}-in-accounts`, userId: id, ...dates };
    await db
      .insert(schema.accounts)
      .values({ ...account, id: `sign-in-${id}`, providerId: "accounts" });
    if (!connected.includes(id)) continue;
    await db.insert(schema.accounts).values({
      ...account,
      id: `permission-${id}`,
      providerId: accessProviderOf("fade-project-making"),
    });
  }
  await db.insert(schema.sorties).values({
    ...{ id: "1", title, kind, status: "completed", shareToken: TOKEN },
    ...{ ledBy: "photographer", requestedBy: "client" },
    ...dates,
  });
  await db
    .insert(schema.sortieAttendees)
    .values({ sortieId: "1", userId: "guest", createdAt: now });
  for (const id of people) {
    await db.insert(schema.sortieDeliveries).values({
      ...{ id: `sent-${id}`, sortieId: "1", transferId: id, sentBy: id },
      ...{ fileCount: 1, sizeBytes: 1, createdAt: now },
      ...{ expiresAt: new Date(1e12), readyAt: now },
    });
  }
  const held = new Held();
  const layer = Layer.merge(Layer.succeed(Database, db), held.layer);
  const run = <A, E>(effect: Effect.Effect<A, E, Database | Fade>) =>
    Effect.runPromiseExit(Effect.provide(effect, layer));
  const ok = async <A, E>(effect: Effect.Effect<A, E, Database | Fade>) => {
    const exit = await run(effect);
    if (Exit.isFailure(exit)) throw Cause.squash(exit.cause);
    return exit.value;
  };
  const refused = async <A, E>(
    effect: Effect.Effect<A, E, Database | Fade>,
  ) => {
    const exit = await run(effect);
    return Exit.isFailure(exit) ? Cause.squash(exit.cause) : null;
  };
  return { db, held, ok, refused };
}

const few = { numRuns: 25 };
const from = (who: Name) => makeProject(who, `sent-${who}`);

describe("the project of a sortie", () => {
  it("is one, of who first made it from files they sent", async () => {
    await fc.assert(
      fc.asyncProperty(
        kind,
        title,
        fc.array(fc.constantFrom(...people), { minLength: 1, maxLength: 6 }),
        async (kind, title, askers) => {
          const { held, ok, refused } = await sortieOf(kind, title);
          const owner = askers.find((who) => mayMake(kind, who));
          const made = new Set<string>();
          for (const who of askers) {
            if (who === owner) made.add((await ok(from(who))).project);
            else expect(await refused(from(who))).toBeInstanceOf(NotAllowed);
          }
          expect([...held.projects.keys()]).toEqual([...made]);
          expect([...held.projects.values()]).toEqual(
            owner ? [{ owner, name: title }] : [],
          );
          for (const who of members) {
            const seen = await ok(listDeliveries(who, TOKEN));
            expect(seen.project).toBe(who === owner ? [...made][0] : null);
            expect(seen.making).toBe(
              owner || !mayMake(kind, who) ? "none" : "ready",
            );
          }
        },
      ),
      few,
    );
  });

  it("is only made from files of one's own", async () => {
    const { held, refused } = await sortieOf("outing");
    for (const who of people) {
      for (const other of people) {
        if (who === other) continue;
        expect(await refused(makeProject(who, `sent-${other}`))).toBeInstanceOf(
          NotAllowed,
        );
      }
    }
    expect(held.projects.size).toBe(0);
  });

  it("can be made later when it did not work", async () => {
    await fc.assert(
      fc.asyncProperty(
        kind,
        fc.constantFrom("away" as const, "refused" as const),
        async (kind, trouble) => {
          const { held, ok, refused } = await sortieOf(kind);
          held.trouble = trouble;
          expect(await refused(from("photographer"))).toBeInstanceOf(
            trouble === "away" ? FadeAway : NotConnected,
          );
          held.trouble = null;
          const seen = await ok(listDeliveries("photographer", TOKEN));
          expect(seen).toMatchObject({ project: null, making: "ready" });
          const { project } = await ok(from("photographer"));
          expect([...held.projects.keys()]).toEqual([project]);
        },
      ),
      few,
    );
  });

  it("waits until its maker allowed it", async () => {
    const { ok, refused } = await sortieOf("shoot", "Shrine", ["client"]);
    const seen = await ok(listDeliveries("photographer", TOKEN));
    expect(seen).toMatchObject({ project: null, making: "unconnected" });
    expect(await refused(from("photographer"))).toBeInstanceOf(NotConnected);
  });

  it("from before is still named to those who were put in it", async () => {
    await fc.assert(
      fc.asyncProperty(
        fc.uuid(),
        fc.subarray<Name>(["client", "guest"]),
        async (projectId, put) => {
          const { db, ok } = await sortieOf("shoot");
          await db.insert(schema.sortieProjects).values({
            ...{ sortieId: "1", projectId, createdBy: "photographer" },
            members: put.map((id) => [`${id}-in-accounts`, "viewer"]),
            createdAt: now,
          });
          for (const who of members) {
            const isIn = who === "photographer" || put.includes(who);
            expect((await ok(listDeliveries(who, TOKEN))).project).toBe(
              isIn ? projectId : null,
            );
          }
          expect(await ok(from("photographer"))).toEqual({
            project: projectId,
          });
        },
      ),
      few,
    );
  });
});

describe("what was sent from the project", () => {
  it("is shown to everyone on the sortie, and to nobody else", async () => {
    await fc.assert(
      fc.asyncProperty(kind, fc.array(release), async (kind, releases) => {
        const { held, ok, refused } = await sortieOf(kind);
        held.releases = releases;
        expect(await ok(listReleases("client", TOKEN))).toEqual([]);
        await ok(from("photographer"));
        for (const who of members) {
          const seen = await ok(listReleases(who, TOKEN));
          expect(seen).toEqual(
            releases.map(({ id, number, name, photos, expiresAt, sender }) => ({
              ...{ id, number, name, photos, sender: sender.name },
              expiresAt: new Date(expiresAt),
              url: expect.stringMatching(new RegExp(`/t/${id}$`)) as string,
            })),
          );
        }
        expect(await refused(listReleases("stranger", TOKEN))).toBeInstanceOf(
          NotAllowed,
        );
      }),
      few,
    );
  });

  it("says when Fade is away, and is nothing once it was taken back", async () => {
    const { held, ok, refused } = await sortieOf("shoot");
    await ok(from("photographer"));
    held.trouble = "away";
    expect(await refused(listReleases("client", TOKEN))).toBeInstanceOf(
      FadeAway,
    );
    held.trouble = "refused";
    expect(await ok(listReleases("client", TOKEN))).toEqual([]);
  });
});
