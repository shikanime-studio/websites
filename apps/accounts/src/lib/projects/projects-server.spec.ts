// @vitest-environment node
import type { ProjectRole } from "@shikanime-studio/app/access/project-roles";
import type { TestAccounts, TestPerson } from "./projects-fixture";
import {
  ProjectSchema,
  ProjectWithPeopleSchema,
} from "@shikanime-studio/app/access/projects";
import { accessScopes } from "@shikanime-studio/app/access/scopes";
import { Schema } from "effect";
import * as fc from "fast-check";
import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";
import { openAccounts } from "./projects-fixture";
import { projectsHttp } from "./projects-server";

// Each request goes to a real database, and there are hundreds.
vi.setConfig({ testTimeout: 180_000 });

/**
 * What the apps ask, against a model of who is in which project. Only the
 * signature of Accounts is made up: a token says the app, the person and the
 * permission. That it is checked is shown beside `callersOf`.
 */

const apps = ["sorties", "transfert"] as const;
const cans = ["read", "make"] as const;
type Can = (typeof cans)[number];

interface Asking {
  readonly app: string;
  readonly person: number;
  readonly can: Can;
}

const scopes = [accessScopes.projects, accessScopes["project-making"]];
let accounts: TestAccounts;
/** The last one uses no app at all. */
let people: TestPerson[];

beforeAll(async () => {
  accounts = await openAccounts();
  people = [];
  for (let at = 0; at < 5; at++) people.push(await accounts.newPerson());
  for (const { id } of people.slice(0, -1)) {
    for (const app of apps) await accounts.allow(id, app, scopes);
  }
}, 60_000);
afterAll(() => accounts.dispose());

const idOf = (person: number) => people[person]?.id ?? "nobody";

const callerWith = (can: Can) => (headers: Headers) => {
  const token = headers.get("authorization") ?? "";
  const [app = "", subject = "", allowed] = token.split(" ");
  return Promise.resolve(
    allowed === can && app && subject ? { app, subject, token } : null,
  );
};
const callers = { read: callerWith("read"), make: callerWith("make") };

const ask = (
  { app, person, can }: Asking,
  method: string,
  path = "",
  body?: object,
) =>
  projectsHttp(
    new Request(`https://accounts.test/api/projects${path}`, {
      method,
      headers: {
        authorization: `${app} ${idOf(person)} ${can}`,
        ...(body && { "content-type": "application/json" }),
      },
      ...(body && { body: JSON.stringify(body) }),
    }),
    { ...accounts.store, callers },
  );

const readProject = Schema.decodeUnknownSync(ProjectSchema);
const readProjects = Schema.decodeUnknownSync(Schema.Array(ProjectSchema));
const readWhole = Schema.decodeUnknownSync(ProjectWithPeopleSchema);

interface Known {
  readonly id: string;
  readonly app: string;
  name: string;
  readonly people: Map<number, ProjectRole>;
}

const who = fc.record({
  app: fc.constantFrom(...apps),
  person: fc.nat(3),
  can: fc.constantFrom<Can>("make", "make", "make", "read"),
});
const role = fc.constantFrom("editor" as const, "viewer" as const);
const name = fc
  .string({ minLength: 1, maxLength: 40 })
  .filter((text) => /\S/.test(text));
const at = fc.nat(3);
const command = fc.oneof(
  fc.record({ kind: fc.constant("make" as const), who, name }),
  fc.record({ kind: fc.constant("rename" as const), who, at, name }),
  {
    weight: 4,
    arbitrary: fc.record({
      kind: fc.constant("setRole" as const),
      who,
      at,
      person: fc.nat(4),
      role,
    }),
  },
  {
    weight: 2,
    arbitrary: fc.record({
      kind: fc.constant("removePerson" as const),
      who,
      at,
      person: fc.nat(4),
    }),
  },
  fc.record({ kind: fc.constant("remove" as const), who, at }),
);
type Command = typeof command extends fc.Arbitrary<infer Made> ? Made : never;

/** The project as this app reaches it for this person, if it does. */
const seen = (
  known: readonly Known[],
  { app, person, can }: Asking,
  id: string,
) =>
  known.find(
    (project) =>
      project.id === id &&
      project.people.has(person) &&
      (can === "read" || project.app === app),
  );

/** What the answer has to be, and what is then so. */
async function check(known: Known[], step: Command) {
  const { who } = step;
  const isMaking = who.can === "make";
  if (step.kind === "make") {
    const answer = await ask(who, "POST", "", { name: step.name });
    expect(answer.status).toBe(isMaking ? 200 : 401);
    if (!isMaking) return;
    const { id, role, owner } = readProject(await answer.json());
    expect([role, owner.id]).toEqual(["owner", idOf(who.person)]);
    known.push({
      id,
      app: who.app,
      name: step.name.trim(),
      people: new Map([[who.person, "owner"]]),
    });
    return;
  }
  const id = known[step.at]?.id ?? "no-such-project";
  const project = seen(known, who, id);
  const isOwner = project?.people.get(who.person) === "owner";
  /** The first of these that is so is what is said. */
  const expected = (more: () => number) =>
    !isMaking ? 401 : !project ? 404 : more();

  if (step.kind === "rename") {
    const { status } = await ask(who, "PATCH", `/${id}`, { name: step.name });
    expect(status).toBe(expected(() => (isOwner ? 204 : 403)));
    if (status === 204 && project) project.name = step.name.trim();
    return;
  }
  if (step.kind === "remove") {
    const { status } = await ask(who, "DELETE", `/${id}`);
    expect(status).toBe(expected(() => (isOwner ? 204 : 403)));
    if (status === 204 && project) known.splice(known.indexOf(project), 1);
    return;
  }
  const path = `/${id}/people/${idOf(step.person)}`;
  const isSelf = step.person === who.person;
  if (step.kind === "setRole") {
    const { status } = await ask(who, "PUT", path, { role: step.role });
    expect(status).toBe(
      expected(() =>
        // The last person never used the app that asks.
        !isOwner || isSelf ? 403 : step.person === 4 ? 404 : 204,
      ),
    );
    if (status === 204) project?.people.set(step.person, step.role);
    return;
  }
  const { status } = await ask(who, "DELETE", path);
  expect(status).toBe(
    expected(() =>
      isOwner === isSelf
        ? 403
        : isSelf || project?.people.has(step.person)
          ? 204
          : 404,
    ),
  );
  if (status === 204) project?.people.delete(step.person);
}

/** Everyone sees what the model says, with each app and permission. */
async function checkAll(known: readonly Known[]) {
  for (const person of people.keys()) {
    for (const app of apps) {
      for (const can of cans) {
        const asking = { app, person, can };
        const answer = await ask(asking, "GET");
        if (person === 4) {
          expect(answer.status).toBe(401);
          continue;
        }
        const listed = readProjects(await answer.json());
        const visible = known.filter(({ id }) => seen(known, asking, id));
        expect(
          listed.map(({ id, name, role }) => ({ id, name, role })),
        ).toEqual(
          expect.arrayContaining(
            visible.map(({ id, name, people }) => ({
              id,
              name,
              role: people.get(person),
            })),
          ),
        );
        expect(listed).toHaveLength(visible.length);
      }
    }
    for (const { id, people: inside } of known) {
      if (person === 4) continue;
      const asking = { app: "transfert", person, can: "read" } as const;
      const answer = await ask(asking, "GET", `/${id}`);
      expect(answer.status).toBe(inside.has(person) ? 200 : 404);
      if (!answer.ok) continue;
      const whole = readWhole(await answer.json());
      expect(new Map(whole.people.map(({ id, role }) => [id, role]))).toEqual(
        new Map(Array.from(inside, ([at, role]) => [idOf(at), role])),
      );
    }
  }
}

describe("projects, as the apps of the studio reach them", () => {
  it("are what a list of people and roles says, whatever is asked", async () => {
    await fc.assert(
      fc.asyncProperty(
        fc.array(name, { minLength: 1, maxLength: 3 }),
        fc.array(command, { minLength: 5, maxLength: 30 }),
        async (names, steps) => {
          await accounts.query("delete from project");
          const known: Known[] = [];
          for (const [person, name] of names.entries()) {
            const who = { app: "sorties", person, can: "make" } as const;
            await check(known, { kind: "make", who, name });
          }
          for (const step of steps) await check(known, step);
          await checkAll(known);
        },
      ),
      { numRuns: 25 },
    );
  });

  it("are one when the same is made again, and nobody else's", async () => {
    await fc.assert(
      fc.asyncProperty(fc.uuid(), name, name, async (id, name, again) => {
        const make = (app: string, person: number, name: string) =>
          ask({ app, person, can: "make" }, "POST", "", { id, name });
        const first = readProject(
          await (await make("sorties", 0, name)).json(),
        );
        expect(first.id).toBe(id);
        const second = await make("sorties", 0, again);
        expect(readProject(await second.json())).toEqual(first);
        // Nobody else gets in with it, and neither does another app.
        expect((await make("sorties", 1, again)).status).toBe(403);
        expect((await make(apps[1] ?? "", 0, again)).status).toBe(403);
      }),
      { numRuns: 15 },
    );
  });

  it("are for nobody once the app is not allowed any more", async () => {
    const { id } = await accounts.newPerson();
    people.push({ ...people[0]!, id });
    const person = people.length - 1;
    for (const can of cans) {
      const asking = { app: "sorties", person, can };
      expect((await ask(asking, "GET")).status).toBe(401);
      // Seeing them is no reason to make them, nor the other way around.
      const other = can === "read" ? scopes[1] : scopes[0];
      await accounts.allow(id, "sorties", [other ?? ""]);
      expect((await ask(asking, "GET")).status).toBe(401);
      await accounts.allow(id, "sorties", scopes);
      expect((await ask(asking, "GET")).status).toBe(200);
      await accounts.disallow(id, "sorties");
      expect((await ask(asking, "GET")).status).toBe(401);
    }
    people.pop();
  });

  it("refuse a role that nobody has, and a name that says nothing", async () => {
    const asking = { app: "sorties", person: 0, can: "make" } as const;
    const { id } = readProject(
      await (await ask(asking, "POST", "", { name: "Kept" })).json(),
    );
    await fc.assert(
      fc.asyncProperty(
        fc.oneof(
          fc.constantFrom("owner", "admin", "member", "editor,owner"),
          fc.string(),
        ),
        fc.constantFrom("", " ", "\n\t", "x".repeat(201)),
        async (role, name) => {
          fc.pre(role !== "editor" && role !== "viewer");
          const path = `/${id}/people/${idOf(1)}`;
          expect((await ask(asking, "PUT", path, { role })).status).toBe(400);
          expect((await ask(asking, "PATCH", `/${id}`, { name })).status).toBe(
            400,
          );
          expect((await ask(asking, "POST", "", { name })).status).toBe(400);
        },
      ),
      { numRuns: 25 },
    );
    const whole = readWhole(await (await ask(asking, "GET", `/${id}`)).json());
    expect(whole.name).toBe("Kept");
    expect(whole.people.map(({ role }) => role)).toEqual(["owner"]);
  });

  it("have one owner, also when the database is asked directly", async () => {
    const asking = { app: "sorties", person: 0, can: "make" } as const;
    const { id } = readProject(
      await (await ask(asking, "POST", "", { name: "Mine" })).json(),
    );
    await expect(
      accounts.query(
        `insert into project_member (id, project_id, user_id, role, created_at)
         values (?, ?, ?, 'owner', 0)`,
        crypto.randomUUID(),
        id,
        idOf(1),
      ),
    ).rejects.toThrow("UNIQUE");
  });
});
