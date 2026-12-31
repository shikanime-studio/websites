// @vitest-environment node
import type { NewShoot } from "@shikanime-studio/fade-sdk/shoot";
import type { TestDatabase, TestPerson } from "./projects-fixture";
import { MostOnShoot, ShootTaskSchema } from "@shikanime-studio/fade-sdk/shoot";
import { Effect, Result } from "effect";
import * as fc from "fast-check";
import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";
import {
  acceptInvitation,
  cancelInvitation,
  declineInvitation,
  invite,
  listInvitations,
  listInvited,
} from "./invitations";
import { openDatabase } from "./projects-fixture";
import { deleteProject, getProject, makeProject } from "./shared-projects";
import {
  addToShoot,
  makeShoot,
  readShoot,
  removeFromShoot,
  setCharacters,
} from "./shoots";

// Each change goes to a real database.
vi.setConfig({ testTimeout: 180_000 });

let fade: TestDatabase;
let maker: TestPerson;
beforeAll(async () => {
  fade = await openDatabase();
  maker = await fade.newPerson({ name: "Maker" });
}, 60_000);
afterAll(() => fade.dispose());

const run = <A, E extends { readonly _tag: string }>(
  what: Effect.Effect<A, E>,
) =>
  Effect.runPromise(Effect.result(Effect.mapError(what, ({ _tag }) => _tag)));

const name = fc.stringMatching(/^[A-Za-z][A-Za-z ]{0,20}[a-z]$/);
const task = fc.constantFrom(...ShootTaskSchema.literals);
const characters = fc.uniqueArray(name, { maxLength: 6 });
const shoot: fc.Arbitrary<NewShoot> = fc.record({
  task,
  characters,
  people: fc.array(fc.record({ name, task, email: fc.constant(null) }), {
    maxLength: 6,
  }),
});

const make = (made: NewShoot, id: string = crypto.randomUUID()) =>
  run(makeShoot(fade.db, maker, { id, name: "Shoot", shoot: made }));
const read = (project: string) =>
  Effect.runPromise(readShoot(fade.db, project));
const newShoot = async (people: NewShoot["people"] = []) => {
  const made = { task: "photographer", characters: [], people } as const;
  return Result.getOrThrow(await make(made)).id;
};
/** The invitations that people of the shoot have not answered. */
const waiting = async (project: string) => {
  const { results } = await fade.query(
    "select invitation_id from shoot_person where project_id = ?",
    project,
  );
  return results.flatMap((row) => Object.values(row)).filter(Boolean);
};

describe("a photoshoot", () => {
  it("has who and what it was made with, its maker first", async () => {
    await fc.assert(
      fc.asyncProperty(shoot, async (made) => {
        const { id } = Result.getOrThrow(await make(made));
        const found = await read(id);
        expect(found?.characters).toEqual(made.characters);
        expect(
          found?.people.map(({ name, task, person }) => [name, task, person]),
        ).toEqual([
          ["Maker", made.task, maker.person],
          ...made.people.map(({ name, task }) => [name, task, null]),
        ]);
        // Asked again when no answer came, it is the same one.
        await make(made, id);
        expect(await read(id)).toEqual(found);
      }),
      { numRuns: 20 },
    );
  });

  it("is no other project, and goes with its own", async () => {
    const plain = Result.getOrThrow(
      await run(makeProject(fade.db, maker, { name: "Plain" })),
    );
    expect(await read(plain.id)).toBeNull();
    expect(
      await run(setCharacters(fade.db, maker, plain.id, ["Someone"])),
    ).toEqual(Result.fail("NotAllowedInProject"));

    const project = await newShoot([
      { name: "Aiko", task: "cosplayer", email: null },
    ]);
    await run(setCharacters(fade.db, maker, project, ["Someone"]));
    await run(deleteProject(fade.db, maker, project));
    expect(await read(project)).toBeNull();
    for (const table of ["shoot_person", "shoot_character"]) {
      const { results } = await fade.query(
        `select 1 from ${table} where project_id = ?`,
        project,
      );
      expect(results).toEqual([]);
    }
  });

  it("has the characters that were said last", async () => {
    const project = await newShoot();
    await fc.assert(
      fc.asyncProperty(characters, async (names) => {
        await run(setCharacters(fade.db, maker, project, names));
        expect((await read(project))?.characters).toEqual(names);
      }),
      { numRuns: 20 },
    );
  });

  it("is changed by its owner only, and hidden from strangers", async () => {
    const guest = await fade.newPerson({ name: "Guest" });
    const stranger = await fade.newPerson({ name: "Stranger" });
    const project = await newShoot([
      { name: "Someone", task: "cosplayer", email: guest.email },
    ]);
    const [invitation] = await Effect.runPromise(
      listInvitations(fade.db, guest),
    );
    await run(acceptInvitation(fade.db, guest, invitation!.id));
    const before = await read(project);
    const added = { name: "Ren", task: "assistant", email: null } as const;
    for (const [who, why] of [
      [guest, "NotAllowedInProject"],
      [stranger, "ProjectNotFound"],
    ] as const) {
      for (const change of [
        run(setCharacters(fade.db, who, project, ["Other"])),
        run(addToShoot(fade.db, who, project, added)),
        run(removeFromShoot(fade.db, who, project, before!.people[0]!.id)),
      ]) {
        expect(await change).toEqual(Result.fail(why));
      }
    }
    expect(await read(project)).toEqual(before);
  });

  it("knows who was invited once they join, and forgets the invitation", async () => {
    await fc.assert(
      fc.asyncProperty(
        fc.constantFrom("accept", "decline", "cancel"),
        fc.boolean(),
        fc.boolean(),
        task,
        async (answer, isLater, isAgain, task) => {
          const guest = await fade.newPerson({ name: "Aiko" });
          const email = guest.email.toUpperCase();
          const person = { name: "A friend", task, email };
          const project = await newShoot(isLater ? [] : [person]);
          if (isLater) await run(addToShoot(fade.db, maker, project, person));
          // Invited again, they are still the one on the shoot.
          const again = { email, role: "viewer" } as const;
          if (isAgain) await run(invite(fade.db, maker, project, again));

          const [mine] = await Effect.runPromise(
            listInvitations(fade.db, guest),
          );
          const [open] = await Effect.runPromise(
            listInvited(fade.db, maker, project),
          );
          expect(mine?.id).toBe(open?.id);
          expect(await waiting(project)).toEqual([mine?.id]);
          const answers = {
            accept: () => run(acceptInvitation(fade.db, guest, mine!.id)),
            decline: () => run(declineInvitation(fade.db, guest, mine!.id)),
            cancel: () => run(cancelInvitation(fade.db, maker, mine!.id)),
          };
          expect(await answers[answer]()).toEqual(Result.succeed(undefined));
          const isIn = answer === "accept";
          expect((await read(project))?.people[1]).toMatchObject({
            ...{ task, name: isIn ? "Aiko" : "A friend" },
            person: isIn ? guest.person : null,
          });
          expect(await waiting(project)).toEqual([]);
        },
      ),
      { numRuns: 20 },
    );
  });

  it("knows who is in the project already", async () => {
    const guest = await fade.newPerson({ name: "Aiko" });
    const person = {
      name: "A",
      task: "cosplayer",
      email: guest.email,
    } as const;
    const project = await newShoot([person]);
    const [mine] = await Effect.runPromise(listInvitations(fade.db, guest));
    await run(acceptInvitation(fade.db, guest, mine!.id));
    await run(
      addToShoot(fade.db, maker, project, { ...person, task: "assistant" }),
    );
    const people = (await read(project))?.people ?? [];
    expect(people.map(({ person }) => person)).toEqual([
      ...[maker.person, guest.person, guest.person],
    ]);
    expect(await waiting(project)).toEqual([]);
  });

  it("loses who is taken off it, who stays in the project", async () => {
    const guest = await fade.newPerson({ name: "Aiko" });
    const project = await newShoot([
      { name: "A", task: "cosplayer", email: guest.email },
    ]);
    const [mine] = await Effect.runPromise(listInvitations(fade.db, guest));
    await run(acceptInvitation(fade.db, guest, mine!.id));
    const theirs = (await read(project))!.people[1]!.id;
    const remove = () => run(removeFromShoot(fade.db, maker, project, theirs));
    expect(await remove()).toEqual(Result.succeed(undefined));
    expect(await remove()).toEqual(Result.fail("PersonNotFound"));
    expect((await read(project))?.people).toHaveLength(1);
    const { people } = Result.getOrThrow(
      await run(getProject(fade.db, maker, project)),
    );
    expect(people.map(({ id }) => id)).toContain(guest.person);
  });

  it("has room for so many people", async () => {
    const project = await newShoot();
    const add = (name: string) =>
      run(
        addToShoot(fade.db, maker, project, {
          ...{ name, task: "assistant", email: null },
        }),
      );
    for (let at = 1; at < MostOnShoot; at++) await add(`Person ${at}`);
    expect(await add("One more")).toEqual(Result.fail("TooMany"));
  });
});
