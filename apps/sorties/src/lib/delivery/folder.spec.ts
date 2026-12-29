// @vitest-environment node
import type { GivenRole } from "@shikanime-studio/app/access/project-roles";
import type { SortieKind } from "../../schema";
import type { Permission } from "./transfert";
import {
  PersonNotFound,
  ProjectNotFound,
} from "@shikanime-studio/app/access/projects";
import { accessProviderOf } from "@shikanime-studio/app/access/scopes";
import { and, eq } from "drizzle-orm";
import { Cause, Effect, Exit, Layer } from "effect";
import * as fc from "fast-check";
import { describe, expect, it } from "vitest";
import { AccountsAway, NotAllowed, NotConnected } from "../../rpc/contract";
import * as schema from "../../schema";
import { Database } from "../database";
import { openDatabase } from "../database-fixture";
import { Teller } from "../news/news";
import {
  dropFolder,
  followPeople,
  getFolder,
  makeFolder,
  tellOfFiles,
} from "./folder";
import { Projects } from "./projects";

const TOKEN = "0123456789abcdef01234567";

/** Everyone there is: the first two own the sortie. */
const people = ["photographer", "client", "ann", "ben", "stranger"] as const;
type Name = (typeof people)[number];
/** Those who come and go. */
const guest = fc.constantFrom<Name>("ann", "ben", "stranger");
const kind = fc.constantFrom<SortieKind>("shoot", "outing");
/** Someone's id in Accounts is not the one that they have here. */
const subjectOf = (name: Name) => `accounts-${name}`;

/** Accounts as an app sees it: the projects that it made, and who is in them. */
class Accounts {
  readonly projects = new Map<
    string,
    { name: string; owner: string; people: Map<string, GivenRole> }
  >();
  isAway = false;
  isRefused = false;
  /** Who does not use Sorties, as far as Accounts knows. */
  readonly unknown = new Set<string>();

  private readonly answer = Effect.suspend(
    (): Effect.Effect<void, NotConnected | AccountsAway> =>
      this.isRefused
        ? Effect.fail(new NotConnected())
        : this.isAway
          ? Effect.fail(new AccountsAway({ cause: "away" }))
          : Effect.void,
  );

  private readonly find = Effect.fnUntraced(
    { self: this },
    function* (id: string) {
      yield* this.answer;
      return this.projects.get(id) ?? (yield* new ProjectNotFound());
    },
  );

  readonly layer = Layer.succeed(Projects, {
    make: ({ userId }: Permission, { id, name }) =>
      Effect.map(this.answer, () => {
        this.projects.set(id, { name, owner: userId, people: new Map() });
      }),
    seat: (_: Permission, id, { person, role }) =>
      Effect.flatMap(
        this.find(id),
        ({ people }): Effect.Effect<void, PersonNotFound> => {
          if (role !== null && !this.unknown.has(person)) {
            return Effect.sync(() => void people.set(person, role));
          }
          return people.delete(person)
            ? Effect.void
            : Effect.fail(new PersonNotFound());
        },
      ),
    remove: (_: Permission, id) =>
      Effect.map(this.find(id), () => {
        this.projects.delete(id);
      }),
  });
}

/** A sortie of `photographer` for `client`. Everyone may make projects. */
async function sortieOf(kind: SortieKind = "outing", isConnected = true) {
  const db = openDatabase();
  const now = new Date();
  const dates = { createdAt: now, updatedAt: now };
  for (const id of people) {
    await db.insert(schema.users).values({
      id,
      name: id,
      email: `${id}@example.com`,
      emailVerified: true,
      ...dates,
    });
    for (const providerId of [
      "accounts",
      ...(isConnected ? [accessProviderOf("project-making")] : []),
    ]) {
      await db.insert(schema.accounts).values({
        id: `${providerId}-${id}`,
        accountId: subjectOf(id),
        providerId,
        userId: id,
        ...dates,
      });
    }
  }
  await db.insert(schema.sorties).values({
    id: "1",
    title: "Shrine",
    kind,
    status: "accepted",
    photographerId: "photographer",
    clientId: "client",
    shareToken: TOKEN,
    ...dates,
  });
  const accounts = new Accounts();
  /** What was told, and to whom. */
  const told: string[][] = [];
  const run = <A, E>(
    effect: Effect.Effect<A, E, Database | Projects | Teller>,
  ) =>
    Effect.runPromiseExit(
      Effect.provide(
        effect,
        Layer.mergeAll(
          Layer.succeed(Database, db),
          accounts.layer,
          Layer.succeed(Teller, (to, { key }) =>
            Effect.sync(() => {
              told.push(...to.map((who) => [key, who]));
            }),
          ),
        ),
      ),
    );
  const ok = async <A, E>(
    effect: Effect.Effect<A, E, Database | Projects | Teller>,
  ) => {
    const exit = await run(effect);
    if (Exit.isFailure(exit)) throw Cause.squash(exit.cause);
    return exit.value;
  };
  const refused = async <A, E>(
    effect: Effect.Effect<A, E, Database | Projects | Teller>,
  ) => {
    const exit = await run(effect);
    return Exit.isFailure(exit) ? Cause.squash(exit.cause) : null;
  };
  const join = (who: Name) =>
    db
      .insert(schema.sortieAttendees)
      .values({ sortieId: "1", userId: who, createdAt: now })
      .onConflictDoNothing();
  const leave = (who: Name) =>
    db
      .delete(schema.sortieAttendees)
      .where(
        and(
          eq(schema.sortieAttendees.sortieId, "1"),
          eq(schema.sortieAttendees.userId, who),
        ),
      );
  const get = (who: Name) => ok(getFolder(who, TOKEN));
  const make = (who: Name) => ok(makeFolder(who, TOKEN));
  /** Who is in the only project, apart from its owner. */
  const inside = () => {
    expect(accounts.projects.size).toBe(1);
    const [project] = accounts.projects.values();
    return Object.fromEntries(project?.people ?? []);
  };
  return { db, accounts, get, inside, join, leave, make, ok, refused, told };
}

const few = { numRuns: 25 };

describe("the folder of a sortie", () => {
  it("is a project with its name, and its people in it", async () => {
    await fc.assert(
      fc.asyncProperty(kind, async (kind) => {
        const { accounts, get, inside, join, make } = await sortieOf(kind);
        await join("ann");
        expect(await get("photographer")).toEqual({
          project: null,
          isMine: false,
          canMake: true,
          isConnected: true,
        });
        await make("photographer");
        const [id] = accounts.projects.keys();
        expect(accounts.projects.get(id ?? "")).toMatchObject({
          name: "Shrine",
          owner: "photographer",
        });
        // On a shoot, the photographer is who adds files.
        const role = kind === "shoot" ? "viewer" : "editor";
        expect(inside()).toEqual({
          [subjectOf("client")]: role,
          [subjectOf("ann")]: role,
        });
        for (const who of ["photographer", "client", "ann"] as const) {
          expect(await get(who)).toMatchObject({
            project: id,
            isMine: who === "photographer",
          });
        }
      }),
      few,
    );
  });

  it("is one, however many ask for it", async () => {
    await fc.assert(
      fc.asyncProperty(
        fc.array(fc.constantFrom<Name>("photographer", "client", "ann"), {
          minLength: 1,
          maxLength: 5,
        }),
        fc.boolean(),
        async (askers, isAtOnce) => {
          const { accounts, get, join, make } = await sortieOf();
          await join("ann");
          if (isAtOnce) await Promise.all(askers.map(make));
          else for (const who of askers) await make(who);
          expect([...accounts.projects.keys()]).toEqual([
            (await get("ann")).project,
          ]);
        },
      ),
      few,
    );
  });

  it("follows who joins and leaves, whatever failed on the way", async () => {
    const step = fc.record({
      who: guest,
      isJoining: fc.boolean(),
      isAway: fc.boolean(),
    });
    await fc.assert(
      fc.asyncProperty(fc.array(step, { maxLength: 8 }), async (steps) => {
        const { accounts, get, inside, join, leave, make, ok } =
          await sortieOf();
        await make("photographer");
        const here = new Set<Name>(["client"]);
        for (const { who, isJoining, isAway } of steps) {
          await (isJoining ? join(who) : leave(who));
          here[isJoining ? "add" : "delete"](who);
          accounts.isAway = isAway;
          // Joining never fails because of Accounts.
          await ok(followPeople(TOKEN));
        }
        accounts.isAway = false;
        await get("photographer");
        expect(new Set(Object.keys(inside()))).toEqual(
          new Set(Array.from(here, subjectOf)),
        );
      }),
      few,
    );
  });

  it("leaves alone who its owner put there or took out in Accounts", async () => {
    const { accounts, get, inside, join, make } = await sortieOf();
    await join("ann");
    await make("photographer");
    const [project] = accounts.projects.values();
    project?.people.set("a-friend", "viewer");
    project?.people.delete(subjectOf("ann"));
    await join("ben");
    await get("photographer");
    expect(new Set(Object.keys(inside()))).toEqual(
      new Set(["a-friend", subjectOf("client"), subjectOf("ben")]),
    );
  });

  it("has everyone else when Accounts can't put someone in", async () => {
    const { accounts, get, inside, join, make } = await sortieOf();
    accounts.unknown.add(subjectOf("client"));
    await join("ann");
    await make("photographer");
    expect(Object.keys(inside())).toEqual([subjectOf("ann")]);
    // They are, as soon as it can.
    accounts.unknown.clear();
    await get("ann");
    expect(Object.keys(inside())).toHaveLength(2);
  });

  it("is gone when its project is", async () => {
    const { accounts, get, join, make } = await sortieOf();
    await make("photographer");
    accounts.projects.clear();
    await join("ann");
    expect((await get("ann")).project).toBeNull();
  });
});

describe("who may do what with the folder", () => {
  it("is refused to anyone who is not on the sortie", async () => {
    const { accounts, make, refused } = await sortieOf();
    for (const isMade of [false, true]) {
      if (isMade) await make("photographer");
      for (const asked of [getFolder, makeFolder, dropFolder, tellOfFiles]) {
        expect(await refused(asked("stranger", TOKEN))).toBeInstanceOf(
          NotAllowed,
        );
      }
      expect(accounts.projects.size).toBe(isMade ? 1 : 0);
    }
  });

  it("is made and filled by the photographer of a shoot", async () => {
    const { get, join, make, refused } = await sortieOf("shoot");
    await join("ann");
    for (const who of ["client", "ann"] as const) {
      expect((await get(who)).canMake).toBe(false);
      expect(await refused(makeFolder(who, TOKEN))).toBeInstanceOf(NotAllowed);
    }
    await make("photographer");
    expect(await refused(tellOfFiles("ann", TOKEN))).toBeInstanceOf(NotAllowed);
  });

  it("is dropped by who made it, for everyone", async () => {
    await fc.assert(
      fc.asyncProperty(fc.boolean(), async (isGone) => {
        const { accounts, get, make, ok, refused } = await sortieOf();
        await make("client");
        expect(await refused(dropFolder("photographer", TOKEN))).toBeInstanceOf(
          NotAllowed,
        );
        if (isGone) accounts.projects.clear();
        await ok(dropFolder("client", TOKEN));
        expect(accounts.projects.size).toBe(0);
        expect((await get("photographer")).project).toBeNull();
      }),
      few,
    );
  });
});

describe("when Accounts can't be used", () => {
  it("no folder is made, and one that is there stays", async () => {
    const without = await sortieOf("outing", false);
    expect((await without.get("client")).isConnected).toBe(false);
    const make = makeFolder("photographer", TOKEN);
    expect(await without.refused(make)).toBeInstanceOf(NotConnected);

    const { accounts, get, ok, refused } = await sortieOf();
    accounts.isAway = true;
    expect(await refused(make)).toBeInstanceOf(AccountsAway);
    expect((await get("client")).project).toBeNull();
    accounts.isAway = false;
    await ok(make);
    accounts.isRefused = true;
    expect(await refused(dropFolder("photographer", TOKEN))).toBeInstanceOf(
      NotConnected,
    );
    expect((await get("client")).project).not.toBeNull();
  });
});

describe("files that were added", () => {
  it("are told to everyone else on the sortie", async () => {
    const { join, make, ok, told } = await sortieOf();
    await join("ann");
    await make("photographer");
    await ok(tellOfFiles("ann", TOKEN));
    expect(told).toEqual([
      ["files/1", "photographer"],
      ["files/1", "client"],
    ]);
  });
});
