// @vitest-environment node
import type {
  ProjectRelease,
  SentRelease,
} from "@shikanime-studio/sdk/project-releases";
import type { TestDatabase, TestPerson } from "./projects-fixture";
import { Effect, Result } from "effect";
import * as fc from "fast-check";
import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";
import { keepRelease, listReleases, MostReleases } from "./project-releases";
import { openDatabase } from "./projects-fixture";
import { deleteProject, makeProject, putPerson } from "./shared-projects";

// Each change goes to a real database, and there are hundreds.
vi.setConfig({ testTimeout: 180_000 });

/** What was sent of a project, against a list of it in memory. */

const Second = 1000;
const Day = 86_400 * Second;
const roles = ["owner", "editor", "viewer", "nobody"] as const;
type Role = (typeof roles)[number];

let fade: TestDatabase;
let people: Record<Role, TestPerson>;
beforeAll(async () => {
  fade = await openDatabase();
  const person = (name: string) => fade.newPerson({ name });
  people = {
    owner: await person("Owner"),
    editor: await person("Editor"),
    viewer: await person("Viewer"),
    nobody: await person("Nobody"),
  };
}, 60_000);
afterAll(() => fade.dispose());

const run = <A, E extends { readonly _tag: string }>(
  what: Effect.Effect<A, E>,
) =>
  Effect.runPromise(Effect.result(Effect.mapError(what, ({ _tag }) => _tag)));
const list = (project: string, as: Role = "viewer") =>
  run(listReleases(fade.db, people[as], project));
const keep = (project: string, as: Role, release: SentRelease) =>
  run(keepRelease(fade.db, people[as], project, release));

async function newProject() {
  const { id } = Result.getOrThrow(
    await run(makeProject(fade.db, people.owner, { name: "Shoot" })),
  );
  for (const role of ["editor", "viewer"] as const) {
    const { person, name, image } = people[role];
    const put = { id: person, name, image, role };
    await run(putPerson(fade.db, people.owner, id, put));
  }
  return id;
}

const transfer = fc.stringMatching(/^[a-z0-9]{20}$/);
const days = fc.integer({ min: -2, max: 30 }).filter((many) => many !== 0);
const release = fc.record({
  id: transfer,
  number: fc.integer({ min: 1, max: 1000 }),
  name: fc.option(fc.string({ maxLength: 200 })),
  photos: fc.integer({ min: 1, max: 50 }),
  // The database counts in seconds.
  expiresAt: days.map(
    (many) => Math.floor(Date.now() / Second) * Second + many * Day,
  ),
});
const own = ({ sentAt: _, sender: __, ...sent }: ProjectRelease) => sent;
const byId = (one: { id: string }, other: { id: string }) =>
  one.id < other.id ? -1 : 1;

describe("releases that were sent of a project", () => {
  it("are those that who may add files said, until they end", async () => {
    await fc.assert(
      fc.asyncProperty(
        fc.uniqueArray(fc.tuple(fc.constantFrom(...roles), release), {
          maxLength: 8,
          selector: ([, { id }]) => id,
        }),
        async (steps) => {
          const project = await newProject();
          const kept = new Map<string, { by: Role; sent: SentRelease }>();
          for (const [by, sent] of steps) {
            const answer = await keep(project, by, sent);
            if (by === "nobody") {
              expect(answer).toEqual(Result.fail("ProjectNotFound"));
            } else if (by === "viewer") {
              expect(answer).toEqual(Result.fail("NotAllowedInProject"));
            } else {
              expect(answer).toEqual(Result.succeed(undefined));
              kept.set(sent.id, { by, sent });
            }
          }
          const open = [...kept.values()].filter(
            ({ sent }) => sent.expiresAt > Date.now(),
          );
          const listed = Result.getOrThrow(await list(project));
          expect(listed.map(own).sort(byId)).toEqual(
            open.map(({ sent }) => sent).sort(byId),
          );
          for (const { id, sender } of listed) {
            const { person, name } = people[kept.get(id)!.by];
            expect(sender).toEqual({ id: person, name });
          }
          const times = listed.map(({ sentAt }) => sentAt);
          expect(times).toEqual([...times].sort((one, other) => other - one));
          expect(await list(project, "nobody")).toEqual(
            Result.fail("ProjectNotFound"),
          );
        },
      ),
      { numRuns: 20 },
    );
  });

  it("are one when the same is sent again, with its newest name", async () => {
    await fc.assert(
      fc.asyncProperty(release, fc.string(), async (sent, name) => {
        const project = await newProject();
        const expiresAt = Date.now() + Day;
        await keep(project, "editor", { ...sent, expiresAt });
        await keep(project, "editor", { ...sent, expiresAt, name });
        // Someone else can't say another thing of it.
        await keep(project, "owner", { ...sent, expiresAt, name: "Theirs" });
        const listed = Result.getOrThrow(await list(project));
        expect(listed.map(({ name }) => name)).toEqual([name]);
      }),
      { numRuns: 10 },
    );
  });

  it("are so many at most, and those that ended make room", async () => {
    const project = await newProject();
    const send = (at: number, expiresAt: number) =>
      keep(project, "owner", {
        ...{ id: String(at).padStart(20, "0"), number: at + 1, name: null },
        ...{ photos: 1, expiresAt },
      });
    for (let at = 0; at < MostReleases; at++) {
      await send(at, Date.now() + Day);
    }
    const more = () => send(MostReleases, Date.now() + Day);
    expect(await more()).toEqual(Result.fail("TooMany"));
    await fade.query(
      "update project_release set expires_at = 1 where transfer_id = ?",
      "0".repeat(20),
    );
    expect(await more()).toEqual(Result.succeed(undefined));
  });

  it("go with the project", async () => {
    const project = await newProject();
    const [sent] = await fc.sample(release, { numRuns: 1 });
    await keep(project, "owner", { ...sent!, expiresAt: Date.now() + Day });
    await run(deleteProject(fade.db, people.owner, project));
    const { results } = await fade.query(
      "select 1 from project_release where project_id = ?",
      project,
    );
    expect(results).toEqual([]);
  });
});
