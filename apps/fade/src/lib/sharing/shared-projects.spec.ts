// @vitest-environment node
import type { ProjectRole } from "@shikanime-studio/fade-sdk/roles";
import type { TestDatabase, TestPerson } from "../../testings/projects";
import { Effect, Result } from "effect";
import * as fc from "fast-check";
import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";
import { usual } from "../../testings/policy";
import { openDatabase } from "../../testings/projects";
import { acceptInvitation, invite, listInvitations } from "./invitations";
import {
  changeRole,
  deleteProject,
  getProject,
  listWithPeople,
  makeProject,
  removePerson,
  renameProject,
} from "./shared-projects";

// Each change goes to a real database, and there are hundreds.
vi.setConfig({ testTimeout: 180_000 });

let fade: TestDatabase;
let people: readonly TestPerson[];
beforeAll(async () => {
  fade = await openDatabase();
  people = await Promise.all([1, 2, 3].map(() => fade.newPerson()));
}, 60_000);
afterAll(() => fade.dispose());

const run = Effect.runPromise;
const who = fc.nat({ max: 2 });
const role = fc.constantFrom("editor" as const, "viewer" as const);
const name = fc
  .string({ minLength: 1, maxLength: 40 })
  .filter((text) => /\S/.test(text));

/** The tag of what it is refused with, or what it gives. */
const asked = <A, E extends { readonly _tag: string }>(
  what: Effect.Effect<A, E>,
) => run(Effect.result(Effect.mapError(what, ({ _tag }) => _tag)));
const done = Result.succeed(undefined);

/** Lets someone in the way that everyone gets in: by an invitation. */
async function letIn(
  project: string,
  host: TestPerson,
  guest: TestPerson,
  role: "editor" | "viewer",
) {
  await run(
    invite(fade.db, host, project, { email: guest.email, role }, usual.sharing),
  );
  for (const { id } of await run(listInvitations(fade.db, guest))) {
    await run(acceptInvitation(fade.db, guest, id, usual.sharing));
  }
}

/** Someone in a project, past all that Fade checks. */
const putRow = (project: string, person: string, name: string, role: string) =>
  fade.query(
    `insert into project_member (project_id, person_id, name, role, joined_at)
     values (?, ?, ?, ?, 0)`,
    ...[project, person, name, role],
  );

const command = fc.oneof(
  fc.record({ kind: fc.constant("rename" as const), who, name }),
  {
    weight: 3,
    arbitrary: fc.record({
      kind: fc.constant("changeRole" as const),
      who,
      whom: who,
      role,
    }),
  },
  {
    weight: 2,
    arbitrary: fc.record({
      kind: fc.constant("removePerson" as const),
      who,
      whom: who,
    }),
  },
  fc.record({ kind: fc.constant("delete" as const), who }),
);
type Command = typeof command extends fc.Arbitrary<infer Made> ? Made : never;

/** A project as a list of its people, or null once it is deleted. */
interface Model {
  name: string;
  readonly roles: Map<number, ProjectRole>;
}

/** Why this is refused, or null when it is not. */
function whyNot({ roles }: Model, step: Command) {
  const role = roles.get(step.who);
  if (!role) return "ProjectNotFound";
  const isOwner = role === "owner";
  if (step.kind === "rename" || step.kind === "delete") {
    return isOwner ? null : "NotAllowedInProject";
  }
  // Nobody changes their own role, and everyone but the owner can leave.
  const isSelf = step.whom === step.who;
  const may =
    step.kind === "removePerson" ? isOwner !== isSelf : isOwner && !isSelf;
  if (!may) return "NotAllowedInProject";
  return roles.has(step.whom) ? null : "PersonNotFound";
}

/** What is so once it was done. */
function afterwards(model: Model, step: Command): Model | null {
  if (step.kind === "delete") return null;
  if (step.kind === "rename") model.name = step.name.trim();
  if (step.kind === "changeRole") model.roles.set(step.whom, step.role);
  if (step.kind === "removePerson") model.roles.delete(step.whom);
  return model;
}

function ask(project: string, step: Command) {
  const asker = people[step.who]!;
  if (step.kind === "rename") {
    return asked(renameProject(fade.db, asker, project, step.name));
  }
  if (step.kind === "delete") {
    return asked(deleteProject(fade.db, asker, project));
  }
  const { person } = people[step.whom]!;
  return asked(
    step.kind === "changeRole"
      ? changeRole(fade.db, asker, project, person, step.role)
      : removePerson(fade.db, asker, project, person),
  );
}

/** Who is in it sees all of it, and everyone else nothing. */
async function check(project: string, model: Model | null) {
  for (const [at, person] of people.entries()) {
    const role = model?.roles.get(at);
    const seen = await asked(getProject(fade.db, person, project));
    if (!model || !role) {
      expect(seen).toEqual(Result.fail("ProjectNotFound"));
      continue;
    }
    const whole = Result.getOrThrow(seen);
    expect(whole).toMatchObject({ name: model.name, role });
    expect(new Map(whole.people.map(({ id, role }) => [id, role]))).toEqual(
      new Map(
        Array.from(model.roles, ([at, role]) => [people[at]!.person, role]),
      ),
    );
  }
}

describe("a project that people share", () => {
  it("is what a list of people and roles says, whatever is asked", async () => {
    await fc.assert(
      fc.asyncProperty(
        fc.array(role, { maxLength: 2 }),
        fc.array(command, { minLength: 3, maxLength: 12 }),
        async (guests, steps) => {
          const [host] = people;
          const { id } = await run(
            makeProject(fade.db, host!, { name: "One" }, usual.sharing),
          );
          let model: Model | null = {
            name: "One",
            roles: new Map([[0, "owner"]]),
          };
          for (const [at, role] of guests.entries()) {
            await letIn(id, host!, people[at + 1]!, role);
            model.roles.set(at + 1, role);
          }
          for (const step of steps) {
            const why: string | null = model
              ? whyNot(model, step)
              : "ProjectNotFound";
            expect(await ask(id, step)).toEqual(why ? Result.fail(why) : done);
            if (model && !why) model = afterwards(model, step);
          }
          await check(id, model);
        },
      ),
      { numRuns: 25 },
    );
  });

  it("is one when the same is made again, and nobody else's", async () => {
    await fc.assert(
      fc.asyncProperty(fc.uuid(), name, name, async (id, name, again) => {
        const [host, other] = people;
        const make = (person: TestPerson, name: string) =>
          asked(makeProject(fade.db, person, { id, name }, usual.sharing));
        const first = await make(host!, name);
        expect(Result.getOrThrow(first)).toMatchObject({ id });
        expect(await make(host!, again)).toEqual(first);
        expect(await make(other!, again)).toEqual(
          Result.fail("NotAllowedInProject"),
        );
      }),
      { numRuns: 15 },
    );
  });

  it("names people as Fade knows them, else as it was told", async () => {
    await fc.assert(
      fc.asyncProperty(fc.uuid(), name, name, async (person, told, own) => {
        const [host] = people;
        const { id } = await run(
          makeProject(fade.db, host!, { name: "One" }, usual.sharing),
        );
        await putRow(id, person, told, "viewer");
        const named = async () => {
          const whole = await run(getProject(fade.db, host!, id));
          return whole.people.find(({ id }) => id === person)?.name;
        };
        expect(await named()).toBe(told);
        // They sign in to Fade, which gives them another id here.
        await fade.newPerson({ person, name: own });
        expect(await named()).toBe(own);
      }),
      { numRuns: 15 },
    );
  });

  it("has one owner, also when the database is asked directly", async () => {
    const [host, other] = people;
    const { id } = await run(
      makeProject(fade.db, host!, { name: "One" }, usual.sharing),
    );
    await expect(putRow(id, other!.person, "Else", "owner")).rejects.toThrow(
      "UNIQUE",
    );
  });
});

describe("the projects of someone", () => {
  it("come with the same people as each of them by itself", async () => {
    await fc.assert(
      fc.asyncProperty(who, fc.uniqueArray(who), async (owner, guests) => {
        const [host] = people.slice(owner);
        const { id } = await run(
          makeProject(fade.db, host!, { name: "One" }, usual.sharing),
        );
        for (const guest of guests.filter((guest) => guest !== owner)) {
          await letIn(id, host!, people[guest]!, "viewer");
        }
        for (const person of people) {
          const all = await run(listWithPeople(fade.db, person));
          const single = await Promise.all(
            all.map(({ id }) => run(getProject(fade.db, person, id))),
          );
          expect(all).toEqual(single);
        }
      }),
      { numRuns: 8 },
    );
  });
});
