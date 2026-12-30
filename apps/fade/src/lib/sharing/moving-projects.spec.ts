// @vitest-environment node
import type { Projects } from "./moving-projects";
import type { TestDatabase } from "./projects-fixture";
import { Schema } from "effect";
import * as fc from "fast-check";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import * as Moving from "./moving-projects";
import { openDatabase } from "./projects-fixture";

let fade: TestDatabase;
beforeAll(async () => {
  fade = await openDatabase();
}, 60_000);
afterAll(() => fade.dispose());

const read = async <Row>(sql: string, row: Schema.Codec<Row>) =>
  Schema.decodeUnknownSync(Schema.Array(row))((await fade.query(sql)).results);
const inFade = async (): Promise<Projects> => ({
  projects: await read(Moving.fromFade.projects, Moving.Project),
  members: await read(Moving.fromFade.members, Moving.Member),
  invitations: await read(Moving.fromFade.invitations, Moving.Invitation),
});

const time = fc.integer({ min: 0, max: 4_000_000_000 });
/** Anything that people type, quotes and lines included. SQL has no NUL. */
const text = fc
  .oneof(fc.string({ unit: "grapheme" }), fc.constant("l'été; --\n"))
  .map((value) => value.replaceAll("\0", ""));

/** Projects as Accounts has them, with ids that no other run used. */
const projects = fc
  .array(
    fc.record({
      name: text,
      made_with: fc.option(fc.constant("sorties")),
      created_at: time,
      people: fc.array(
        fc.record({ name: text, image: fc.option(text), joined_at: time }),
        { minLength: 1, maxLength: 4 },
      ),
      invited: fc.array(
        fc.record({
          email: fc.constantFrom("a@b.test", "o'neil@b.test", "c@b.test"),
          role: fc.constantFrom("editor" as const, "viewer" as const),
          created_at: time,
          expires_at: time,
          hasOpenedFade: fc.boolean(),
        }),
        { maxLength: 5 },
      ),
    }),
    { maxLength: 4 },
  )
  .map((made): Projects => {
    const all = made.map((one) => ({ ...one, id: crypto.randomUUID() }));
    return {
      projects: all.map(({ id, name, made_with, created_at }) => ({
        ...{ id, name, made_with, created_at },
      })),
      members: all.flatMap(({ id, people }) =>
        people.map((person, index) => ({
          ...person,
          project_id: id,
          person_id: crypto.randomUUID(),
          role: index === 0 ? ("owner" as const) : ("viewer" as const),
        })),
      ),
      invitations: all.flatMap(({ id, invited }) =>
        invited.map(({ hasOpenedFade, ...invitation }) => ({
          ...invitation,
          id: crypto.randomUUID(),
          project_id: id,
          invited_by: hasOpenedFade ? "known" : "stranger",
        })),
      ),
    };
  });

describe("moving projects from Accounts", () => {
  it("brings everything as it was, however often it is run", async () => {
    const { user } = await fade.newPerson({ person: "known" });
    const known = await read(Moving.fromFade.known, Moving.Known);
    expect(known).toContainEqual({ person_id: "known", user_id: user });
    await fc.assert(
      fc.asyncProperty(projects, async (there) => {
        const { left, ...expected } = Moving.forFade(there, known);
        const statements = Moving.statementsFor(expected);
        const before = Moving.missingIn(await inFade(), expected);
        expect(before).toHaveLength(statements.length);
        for (const _ of ["once", "again"]) {
          for (const statement of statements) await fade.query(statement);
          expect(Moving.missingIn(await inFade(), expected)).toEqual([]);
        }
        expect(expected.invitations.length + left.length).toBe(
          there.invitations.length,
        );
        expect(expected.projects).toEqual(there.projects);
        expect(expected.members).toEqual(there.members);
      }),
      { numRuns: 30 },
    );
  }, 120_000);

  it("leaves behind only what Fade can't hold", async () => {
    await fc.assert(
      fc.property(projects, (there) => {
        const known = [{ person_id: "known", user_id: "user" }];
        const { left, invitations } = Moving.forFade(there, known);
        const addressOf = (one: { project_id: string; email: string }) =>
          `${one.project_id} ${one.email}`;
        const moved = new Map(invitations.map((one) => [addressOf(one), one]));
        expect(moved.size).toBe(invitations.length);
        for (const one of there.invitations) {
          if (!left.includes(one.id) || one.invited_by === "stranger") continue;
          const other = moved.get(addressOf(one));
          expect(other?.expires_at).toBeGreaterThanOrEqual(one.expires_at);
        }
      }),
    );
  });

  it("notices each thing that is missing or changed", async () => {
    await fc.assert(
      fc.property(projects, fc.nat(), fc.boolean(), (there, at, isGone) => {
        fc.pre(there.members.length > 0);
        const index = at % there.members.length;
        const members = isGone
          ? there.members.filter((_, place) => place !== index)
          : there.members.map((one, place) =>
              place === index ? { ...one, name: `${one.name}!` } : one,
            );
        const missing = Moving.missingIn({ ...there, members }, there);
        const { person_id, project_id } = there.members[index]!;
        expect(missing).toEqual([`person ${person_id} of ${project_id}`]);
      }),
    );
  });

  it("finds the files whose project is nowhere", async () => {
    await fc.assert(
      fc.property(projects, fc.array(fc.uuid()), (there, lost) => {
        const named = [...there.projects.map(({ id }) => id), ...lost];
        expect(
          Moving.withoutProject(
            named.map((project_id) => ({ project_id })),
            there,
          ),
        ).toEqual([...new Set(lost)]);
      }),
    );
  });
});
