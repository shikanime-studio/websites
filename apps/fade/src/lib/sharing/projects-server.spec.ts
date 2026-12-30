// @vitest-environment node
import type { ProjectRole } from "@shikanime-studio/sdk/project-roles";
import type { RpcClient, RpcClientError } from "effect/rpc";
import type { TestDatabase } from "./projects-fixture";
import type { ProjectsServerOptions } from "./projects-server";
import { ProjectRpcs } from "@shikanime-studio/sdk/project-calls";
import { Effect, Layer, Result } from "effect";
import { FetchHttpClient, HttpClient, HttpClientRequest } from "effect/http";
import { RpcClient as Client, RpcSerialization } from "effect/rpc";
import * as fc from "fast-check";
import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";
import { keepRelease } from "./project-releases";
import { openDatabase } from "./projects-fixture";
import { answerProjects } from "./projects-server";
import { MostPeople } from "./shared-projects";

// Each call goes to a real database, and there are hundreds.
vi.setConfig({ testTimeout: 180_000 });

/**
 * What the apps ask, against a model of who is in which project. Only the
 * signature of Accounts is made up: a token says the app, the person and the
 * permission. That it is checked is shown beside `callersOf`.
 */

const apps = ["sorties", "transfert"] as const;
const cans = ["read", "make"] as const;
type Can = (typeof cans)[number];
const People = 5;

interface Asking {
  readonly app: string;
  readonly person: number;
  readonly can: Can;
}

let fade: TestDatabase;
beforeAll(async () => {
  fade = await openDatabase();
}, 60_000);
afterAll(() => fade.dispose());

const idOf = (person: number) => `person-${person}`;
const nameOf = (person: number) => `Person ${person}`;

const callerWith = (can: Can) => (headers: Headers) => {
  const token = headers.get("authorization") ?? "";
  const [, app = "", subject = "", allowed] = token.split(/[ /]/);
  return Promise.resolve(allowed === can ? { app, subject, token } : null);
};
const options = (): ProjectsServerOptions => ({
  db: fade.db,
  callers: { read: callerWith("read"), make: callerWith("make") },
  profileOf: ({ subject }) =>
    Promise.resolve({ name: `${subject} of Accounts`, image: null }),
});

type Calls = RpcClient.FromGroup<
  typeof ProjectRpcs,
  RpcClientError.RpcClientError
>;

/** Asks over HTTP, as another app does. The tag of what it is refused with. */
const ask = <A, E extends { readonly _tag: string }>(
  { app, person, can }: Asking,
  use: (calls: Calls) => Effect.Effect<A, E>,
) =>
  Effect.runPromise(
    Client.make(ProjectRpcs).pipe(
      Effect.flatMap(use),
      Effect.mapError(({ _tag }) => _tag),
      Effect.result,
      Effect.scoped,
      Effect.provide(
        Client.layerProtocolHttp({
          url: "https://fade.test/rpc/projects",
          transformClient: HttpClient.mapRequest(
            HttpClientRequest.bearerToken(`${app}/${idOf(person)}/${can}`),
          ),
        }).pipe(
          Layer.provide([FetchHttpClient.layer, RpcSerialization.layerJson]),
        ),
      ),
      Effect.provideService(FetchHttpClient.Fetch, (input, init) =>
        answerProjects(new Request(input, init), options()),
      ),
    ),
  );
const done = Result.succeed(undefined);
const refused = Result.fail;

interface Known {
  readonly id: string;
  readonly app: string;
  name: string;
  readonly people: Map<number, ProjectRole>;
}

const who = fc.record({
  app: fc.constantFrom(...apps),
  person: fc.nat(People - 1),
  can: fc.constantFrom<Can>("make", "make", "make", "read"),
});
const role = fc.constantFrom("editor" as const, "viewer" as const);
const name = fc
  .string({ minLength: 1, maxLength: 40 })
  .filter((text) => /\S/.test(text));
const at = fc.nat(3);
const person = fc.nat(People - 1);
const command = fc.oneof(
  fc.record({ kind: fc.constant("make" as const), who, name }),
  fc.record({ kind: fc.constant("rename" as const), who, at, name }),
  {
    weight: 4,
    arbitrary: fc.record({
      kind: fc.constant("putPerson" as const),
      ...{ who, at, person, role },
    }),
  },
  {
    weight: 2,
    arbitrary: fc.record({
      kind: fc.constant("removePerson" as const),
      ...{ who, at, person },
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
    const made = await ask(who, (calls) => calls.make({ name: step.name }));
    if (!isMaking) return expect(made).toEqual(refused("NotAuthorized"));
    const { id, role, owner } = Result.getOrThrow(made);
    expect([role, owner.id]).toEqual(["owner", idOf(who.person)]);
    return known.push({
      ...{ id, app: who.app, name: step.name.trim() },
      people: new Map([[who.person, "owner"]]),
    });
  }
  const project = known[step.at]?.id ?? "no-such-project";
  const found = seen(known, who, project);
  const isOwner = found?.people.get(who.person) === "owner";
  /** The first of these that is so is what is said. */
  const expected = (more: () => string | null) => {
    if (!isMaking) return refused("NotAuthorized");
    const why = found ? more() : "ProjectNotFound";
    return why === null ? done : refused(why);
  };
  const ownerOnly = () => (isOwner ? null : "NotAllowedInProject");
  const isDone = (answer: unknown, more: () => string | null) => {
    expect(answer).toEqual(expected(more));
    return isMaking && found && more() === null ? found : null;
  };

  if (step.kind === "rename") {
    const { name } = step;
    const answer = await ask(who, (calls) => calls.rename({ project, name }));
    const renamed = isDone(answer, ownerOnly);
    if (renamed) renamed.name = name.trim();
    return;
  }
  if (step.kind === "remove") {
    const answer = await ask(who, (calls) => calls.remove({ project }));
    const removed = isDone(answer, ownerOnly);
    if (removed) known.splice(known.indexOf(removed), 1);
    return;
  }
  const isSelf = step.person === who.person;
  if (step.kind === "putPerson") {
    const { person, role } = step;
    const put = {
      ...{ id: idOf(person), name: nameOf(person), image: null, role },
    };
    const answer = await ask(who, (calls) =>
      calls.putPerson({ project, person: put }),
    );
    const changed = isDone(answer, () =>
      isOwner && !isSelf ? null : "NotAllowedInProject",
    );
    changed?.people.set(person, role);
    return;
  }
  const answer = await ask(who, (calls) =>
    calls.removePerson({ project, person: idOf(step.person) }),
  );
  const left = isDone(answer, () => {
    if (isOwner === isSelf) return "NotAllowedInProject";
    return found?.people.has(step.person) ? null : "PersonNotFound";
  });
  left?.people.delete(step.person);
}

/** Everyone sees what the model says, with each app and permission. */
async function checkAll(known: readonly Known[]) {
  for (let person = 0; person < People; person++) {
    for (const app of apps) {
      for (const can of cans) {
        const asking = { app, person, can };
        const listed = Result.getOrThrow(
          await ask(asking, (calls) => calls.list()),
        );
        const visible = known.filter(({ id }) => seen(known, asking, id));
        expect(
          new Map(listed.map(({ id, name, role }) => [id, { name, role }])),
        ).toEqual(
          new Map(
            visible.map(({ id, name, people }) => [
              id,
              { name, role: people.get(person) },
            ]),
          ),
        );
        for (const { id, people } of known) {
          const answer = await ask(asking, (calls) =>
            calls.get({ project: id }),
          );
          if (!seen(known, asking, id)) {
            expect(answer).toEqual(refused("ProjectNotFound"));
            continue;
          }
          const whole = Result.getOrThrow(answer);
          expect(
            new Map(whole.people.map(({ id, role }) => [id, role])),
          ).toEqual(
            new Map(Array.from(people, ([at, role]) => [idOf(at), role])),
          );
        }
      }
    }
  }
}

const owning = { app: "sorties", person: 0, can: "make" } as const;
const makeOne = async (name = "Mine") =>
  Result.getOrThrow(await ask(owning, (calls) => calls.make({ name })));

describe("projects that people share, as the other apps reach them", () => {
  it("are what a list of people and roles says, whatever is asked", async () => {
    await fc.assert(
      fc.asyncProperty(
        fc.array(name, { minLength: 1, maxLength: 3 }),
        fc.array(command, { minLength: 5, maxLength: 30 }),
        async (names, steps) => {
          await fade.query("delete from project");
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
        const make = (asking: Partial<Asking>, name: string) =>
          ask({ ...owning, ...asking }, (calls) => calls.make({ id, name }));
        const first = await make({}, name);
        expect(Result.getOrThrow(first)).toMatchObject({ id });
        expect(await make({}, again)).toEqual(first);
        // Nobody else gets in with it, and neither does another app.
        const no = refused("NotAllowedInProject");
        expect(await make({ person: 1 }, again)).toEqual(no);
        expect(await make({ app: "transfert" }, again)).toEqual(no);
      }),
      { numRuns: 15 },
    );
  });

  it("are for nobody without a permission of Accounts", async () => {
    const asking = { ...owning, can: "nothing" as Can };
    expect(await ask(asking, (calls) => calls.list())).toEqual(
      refused("NotAuthorized"),
    );
  });

  it("name people as Fade knows them, else as the app said", async () => {
    await fc.assert(
      fc.asyncProperty(fc.uuid(), name, name, async (id, said, own) => {
        const { id: project } = await makeOne();
        const person = { id, name: said, image: null, role: "viewer" } as const;
        await ask(owning, (calls) => calls.putPerson({ project, person }));
        const named = async () => {
          const whole = await ask(owning, (calls) => calls.get({ project }));
          return Result.getOrThrow(whole).people.map(({ name }) => name);
        };
        expect((await named()).sort()).toEqual(
          [said, "person-0 of Accounts"].sort(),
        );
        // They sign in to Fade, which gives them another id here.
        await fade.newPerson({ person: id, name: own });
        expect((await named()).sort()).toEqual(
          [own, "person-0 of Accounts"].sort(),
        );
      }),
      { numRuns: 15 },
    );
  });

  it("have room for so many people, who can still change roles", async () => {
    const { id: project } = await makeOne();
    const put = (at: number, role: "editor" | "viewer") =>
      ask(owning, (calls) =>
        calls.putPerson({
          project,
          person: { id: `guest-${at}`, name: "Guest", image: null, role },
        }),
      );
    for (let at = 1; at < MostPeople; at++) {
      expect(await put(at, "viewer")).toEqual(done);
    }
    expect(await put(MostPeople, "viewer")).toEqual(refused("TooMany"));
    expect(await put(1, "editor")).toEqual(done);
  });

  it("tell what was sent, to who may see the project", async () => {
    const { id: project } = await makeOne();
    const owner = await fade.newPerson({ person: idOf(owning.person) });
    const release = {
      ...{ id: "0".repeat(20), number: 1, name: null, photos: 1 },
      expiresAt: (Math.floor(Date.now() / 1000) + 60) * 1000,
    };
    await Effect.runPromise(keepRelease(fade.db, owner, project, release));
    const releases = (asking: Partial<Asking>) =>
      ask({ ...owning, ...asking }, (calls) => calls.releases({ project }));
    const sender = { id: owner.person, name: owner.name };
    for (const asking of [{}, { app: "transfert", can: "read" }] as const) {
      expect(Result.getOrThrow(await releases(asking))).toMatchObject([
        { ...release, sender },
      ]);
    }
    const no = refused("ProjectNotFound");
    expect(await releases({ person: 1 })).toEqual(no);
    expect(await releases({ app: "transfert" })).toEqual(no);
  });

  it("have one owner, also when the database is asked directly", async () => {
    const { id } = await makeOne();
    await expect(
      fade.query(
        `insert into project_member
          (project_id, person_id, name, role, joined_at)
         values (?, ?, 'Else', 'owner', 0)`,
        ...[id, idOf(1)],
      ),
    ).rejects.toThrow("UNIQUE");
  });
});
