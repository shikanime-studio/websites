import type { ProjectAction } from "@shikanime-studio/fade-sdk/roles";
import type {
  NewShoot,
  NewShootPerson,
  Shoot,
} from "@shikanime-studio/fade-sdk/shoot";
import type { Guest } from "./invitations";
import type { Asker, Database, NamedAsker } from "./shared-projects";
import {
  NotAllowedInProject,
  PersonNotFound,
  TooMany,
} from "@shikanime-studio/fade-sdk/project";
import { MostOnShoot } from "@shikanime-studio/fade-sdk/shoot";
import { and, asc, eq, lt, sql } from "drizzle-orm";
import { Clock, Effect } from "effect";
import { shootCharacters, shootPeople, shoots, users } from "../../schema";
import { invite, memberWith } from "./invitations";
import { allowed, known, makeProject, refusal } from "./shared-projects";

/** Photoshoots: who does what on the day, and the characters of a project. */

const changing: ProjectAction = { organization: ["update"] };

const seconds = (at: number) => Math.floor(at / 1000);

/** Null for a project that is no photoshoot. Ask first if they may see it. */
export const readShoot = Effect.fnUntraced(function* (
  db: Database,
  project: string,
) {
  const [[shoot], characters, people] = yield* Effect.promise(() =>
    db.batch([
      db
        .select({ id: shoots.projectId })
        .from(shoots)
        .where(eq(shoots.projectId, project)),
      db
        .select({ name: shootCharacters.name })
        .from(shootCharacters)
        .where(eq(shootCharacters.projectId, project))
        .orderBy(asc(shootCharacters.position)),
      db
        .select({
          id: shootPeople.id,
          name: sql<string>`coalesce(
            ${known(users.name, shootPeople.personId)}, ${shootPeople.name}
          )`,
          task: shootPeople.task,
          person: shootPeople.personId,
        })
        .from(shootPeople)
        .where(eq(shootPeople.projectId, project))
        .orderBy(sql`${shootPeople}.rowid`),
    ]),
  );
  if (!shoot) return null;
  return {
    characters: characters.map(({ name }) => name),
    people,
  } satisfies Shoot;
});

/**
 * Invites someone who has an address, or finds them in the project already.
 * Says how they are known on the shoot.
 */
const letIn = Effect.fnUntraced(function* (
  db: Database,
  asker: Guest,
  project: string,
  { email, name, task }: NewShootPerson,
) {
  const known = { name, task, personId: null, invitationId: null };
  if (email === null) return known;
  return yield* invite(db, asker, project, { email, role: "viewer" }).pipe(
    Effect.map((invitationId) => ({ ...known, invitationId })),
    Effect.catchTag("AlreadyInProject", () =>
      Effect.map(
        Effect.promise(() => memberWith(db, project, email)),
        (personId) => ({ ...known, personId }),
      ),
    ),
  );
});

/** With the id of a shoot that they made already, it is that shoot. */
export const makeShoot = Effect.fnUntraced(function* (
  db: Database,
  asker: NamedAsker & Guest,
  {
    id,
    name,
    shoot,
  }: { readonly id: string; readonly name: string; readonly shoot: NewShoot },
) {
  const project = yield* makeProject(db, asker, { id, name });
  const people = yield* Effect.forEach(shoot.people, (person) =>
    letIn(db, asker, id, person),
  );
  if ((yield* readShoot(db, id)) !== null) return project;
  const createdAt = new Date(yield* Clock.currentTimeMillis);
  const inIt = { projectId: id, createdAt };
  const maker = { task: shoot.task, personId: asker.person, name: asker.name };
  yield* Effect.promise(() =>
    db.batch([
      db.insert(shoots).values(inIt),
      ...[maker, ...people].map((person) =>
        db
          .insert(shootPeople)
          .values({ ...inIt, ...person, id: crypto.randomUUID() }),
      ),
      ...shoot.characters.map((name, position) =>
        db.insert(shootCharacters).values({ projectId: id, position, name }),
      ),
    ]),
  );
  return project;
});

/** Fails for who may not change the shoot, and when there is none. */
const mayChange = Effect.fnUntraced(function* (
  db: Database,
  asker: Asker,
  project: string,
) {
  yield* refusal(db, asker, project, changing);
  if ((yield* readShoot(db, project)) === null) {
    return yield* new NotAllowedInProject();
  }
});

/** These, and no others. */
export const setCharacters = Effect.fnUntraced(function* (
  db: Database,
  asker: Asker,
  project: string,
  names: readonly string[],
) {
  yield* mayChange(db, asker, project);
  const may = allowed(db, asker, project, changing);
  yield* Effect.promise(() =>
    db.batch([
      db
        .delete(shootCharacters)
        .where(and(eq(shootCharacters.projectId, project), may)),
      ...names.map((name, position) =>
        db.insert(shootCharacters).select(
          db
            .select({
              projectId: shoots.projectId,
              position: sql`${position}`.as("position"),
              name: sql`${name}`.as("name"),
            })
            .from(shoots)
            .where(and(eq(shoots.projectId, project), may)),
        ),
      ),
    ]),
  );
});

export const addToShoot = Effect.fnUntraced(function* (
  db: Database,
  asker: Guest,
  project: string,
  person: NewShootPerson,
) {
  yield* mayChange(db, asker, project);
  const { name, task, personId, invitationId } = yield* letIn(
    ...([db, asker, project, person] as const),
  );
  const now = yield* Clock.currentTimeMillis;
  const added = yield* Effect.promise(() =>
    db
      .insert(shootPeople)
      .select(
        db
          .select({
            id: sql`${crypto.randomUUID()}`.as("id"),
            projectId: shoots.projectId,
            personId: sql`${personId}`.as("person_id"),
            name: sql`${name}`.as("name"),
            task: sql`${task}`.as("task"),
            invitationId: sql`${invitationId}`.as("invitation_id"),
            createdAt: sql`${seconds(now)}`.as("created_at"),
          })
          .from(shoots)
          .where(
            and(
              eq(shoots.projectId, project),
              allowed(db, asker, project, changing),
              lt(
                sql`(select count(*) from ${shootPeople} as inside
                  where inside.project_id = ${project})`,
                MostOnShoot,
              ),
            ),
          ),
      )
      .returning({ id: shootPeople.id }),
  );
  if (added.length === 0) {
    yield* mayChange(db, asker, project);
    return yield* new TooMany();
  }
});

/** They stay in the project, and in what they were invited to. */
export const removeFromShoot = Effect.fnUntraced(function* (
  db: Database,
  asker: Asker,
  project: string,
  person: string,
) {
  const gone = yield* Effect.promise(() =>
    db
      .delete(shootPeople)
      .where(
        and(
          eq(shootPeople.id, person),
          eq(shootPeople.projectId, project),
          allowed(db, asker, project, changing),
        ),
      )
      .returning({ id: shootPeople.id }),
  );
  if (gone.length > 0) return;
  yield* refusal(db, asker, project, changing);
  return yield* new PersonNotFound();
});
