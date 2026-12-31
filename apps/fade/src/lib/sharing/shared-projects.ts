import type {
  NewProject,
  Project,
  ProjectWithPeople,
} from "@shikanime-studio/fade-sdk/project";
import type { NewPerson } from "@shikanime-studio/fade-sdk/projects";
import type {
  GivenRole,
  ProjectAction,
} from "@shikanime-studio/fade-sdk/roles";
import type { SQL } from "drizzle-orm";
import type { DrizzleD1Database } from "drizzle-orm/d1";
import type { SQLiteColumn } from "drizzle-orm/sqlite-core";
import type { Schema } from "../../schema";
import {
  NotAllowedInProject,
  PersonNotFound,
  ProjectNotFound,
  TooMany,
} from "@shikanime-studio/fade-sdk/project";
import { mayInProject, rolesThatMay } from "@shikanime-studio/fade-sdk/roles";
import {
  and,
  asc,
  count,
  eq,
  exists,
  inArray,
  lt,
  ne,
  or,
  sql,
} from "drizzle-orm";
import { alias } from "drizzle-orm/sqlite-core";
import { Effect } from "effect";
import { accounts, projectMembers, projects, users } from "../../schema";

/**
 * The projects that people share. Each change says in its own statement who may
 * do it: nobody can lose the right between the question and the change.
 */

export type Database = DrizzleD1Database<Schema>;

/** The most people in one project. */
export const MostPeople = 100;
/** The most projects that someone is in. */
export const MostProjects = 500;

/** Who asks. */
export interface Asker {
  /** The person, by their id in Accounts. */
  readonly person: string;
  /** The app that may only reach what it made, or null for all of them. */
  readonly app: string | null;
}

/** Who asks, with what to call them: they may not be known here yet. */
export interface NamedAsker extends Asker {
  readonly name: string;
  readonly image: string | null;
}

const me = alias(projectMembers, "me");
const owner = alias(projectMembers, "owner");

/** `project_member`, under any of its names in a statement. */
type PersonColumns = Record<"personId" | "name" | "image", SQLiteColumn>;

/** What Fade knows of someone goes before what an app said of them. */
export const known = (column: SQLiteColumn, person: SQLiteColumn) =>
  sql`(select ${column} from ${users}
    inner join ${accounts} on ${accounts.userId} = ${users.id}
    where ${accounts.providerId} = 'accounts'
      and ${accounts.accountId} = ${person} limit 1)`;
const nameOf = (table: PersonColumns) =>
  sql<string>`coalesce(${known(users.name, table.personId)}, ${table.name})`;
const imageOf = (table: PersonColumns) =>
  sql<
    string | null
  >`coalesce(${known(users.image, table.personId)}, ${table.image})`;

/** What this app may reach at all. */
const reached = ({ app }: Asker): SQL | undefined =>
  app === null ? undefined : eq(projects.madeWith, app);

/** What everyone in a project is told about it. */
const mine = (db: Database, asker: Asker, which?: SQL) =>
  db
    .select({
      id: projects.id,
      name: projects.name,
      role: me.role,
      owner: { id: owner.personId, name: nameOf(owner) },
    })
    .from(projects)
    .innerJoin(
      me,
      and(eq(me.projectId, projects.id), eq(me.personId, asker.person)),
    )
    .innerJoin(
      owner,
      and(eq(owner.projectId, projects.id), eq(owner.role, "owner")),
    )
    .where(and(reached(asker), which));

/** Inside a statement: this project is reached, and the role allows it. */
export const allowed = (
  db: Database,
  asker: Asker,
  project: string,
  action: ProjectAction,
): SQL =>
  exists(
    db
      .select({ one: sql`1` })
      .from(projects)
      .innerJoin(me, eq(me.projectId, projects.id))
      .where(
        and(
          eq(projects.id, project),
          eq(me.personId, asker.person),
          inArray(me.role, rolesThatMay(action)),
          reached(asker),
        ),
      ),
  );

export const findProject = Effect.fnUntraced(function* (
  db: Database,
  asker: Asker,
  project: string,
) {
  const [found] = yield* Effect.promise(() =>
    mine(db, asker, eq(projects.id, project)).limit(1),
  );
  return found ?? (yield* new ProjectNotFound());
});

/** Why nothing changed: no such project, or not with this role. */
export const refusal = Effect.fnUntraced(function* (
  db: Database,
  asker: Asker,
  project: string,
  action: ProjectAction,
) {
  const { role } = yield* findProject(db, asker, project);
  if (!mayInProject(role, action)) return yield* new NotAllowedInProject();
});

export const listProjects = (
  db: Database,
  asker: Asker,
): Effect.Effect<Project[]> =>
  Effect.promise(() =>
    mine(db, asker).orderBy(asc(projects.name), asc(projects.id)),
  );

/** What the others in a project see of someone. */
const personColumns = {
  id: projectMembers.personId,
  name: nameOf(projectMembers),
  image: imageOf(projectMembers),
  role: projectMembers.role,
};
/** The owner first. */
const inOrder = [
  sql`${projectMembers.role} <> 'owner'`,
  asc(nameOf(projectMembers)),
  asc(projectMembers.personId),
];

/** All that someone is in, with who else is. */
export const listWithPeople = Effect.fnUntraced(function* (
  db: Database,
  asker: Asker,
) {
  const [found, members] = yield* Effect.all(
    [
      listProjects(db, asker),
      Effect.promise(() =>
        db
          .select({ project: projectMembers.projectId, person: personColumns })
          .from(projectMembers)
          .innerJoin(
            me,
            and(
              eq(me.projectId, projectMembers.projectId),
              eq(me.personId, asker.person),
            ),
          )
          .orderBy(...inOrder),
      ),
    ],
    { concurrency: "unbounded" },
  );
  return found.map((one): ProjectWithPeople => ({
    ...one,
    people: members.flatMap(({ project, person }) =>
      project === one.id ? [person] : [],
    ),
  }));
});

export const getProject = Effect.fnUntraced(function* (
  db: Database,
  asker: Asker,
  project: string,
) {
  const found = yield* findProject(db, asker, project);
  const people = yield* Effect.promise(() =>
    db
      .select(personColumns)
      .from(projectMembers)
      .where(eq(projectMembers.projectId, project))
      .orderBy(...inOrder),
  );
  return { ...found, people } satisfies ProjectWithPeople;
});

/** With the id of a project that they made already, it is that project. */
export const makeProject = Effect.fnUntraced(function* (
  db: Database,
  asker: NamedAsker,
  { id = crypto.randomUUID(), name }: NewProject,
) {
  const [inside] = yield* Effect.promise(() =>
    db
      .select({ projects: count() })
      .from(projectMembers)
      .where(eq(projectMembers.personId, asker.person)),
  );
  const now = new Date();
  if ((inside?.projects ?? 0) < MostProjects) {
    // One that is there already has an owner, and then neither adds anything.
    yield* Effect.promise(() =>
      db.batch([
        db
          .insert(projects)
          .values({
            ...{ id, name: name.trim(), createdAt: now },
            madeWith: asker.app,
          })
          .onConflictDoNothing(),
        db
          .insert(projectMembers)
          .values({
            ...{ projectId: id, personId: asker.person, role: "owner" },
            ...{ name: asker.name, image: asker.image, joinedAt: now },
          })
          .onConflictDoNothing(),
      ]),
    );
  }
  const made = yield* findProject(db, asker, id).pipe(
    // Of someone else, who is not to be told about it.
    Effect.mapError(() =>
      (inside?.projects ?? 0) < MostProjects
        ? new NotAllowedInProject()
        : new TooMany(),
    ),
  );
  if (made.role !== "owner") return yield* new NotAllowedInProject();
  return made;
});

export const renameProject = Effect.fnUntraced(function* (
  db: Database,
  asker: Asker,
  project: string,
  name: string,
) {
  const action: ProjectAction = { organization: ["update"] };
  const { meta } = yield* Effect.promise(() =>
    db
      .update(projects)
      .set({ name: name.trim() })
      .where(and(eq(projects.id, project), allowed(db, asker, project, action)))
      .run(),
  );
  if (meta.changes === 0) yield* refusal(db, asker, project, action);
});

/** For everyone in it. Its people go with it. */
export const deleteProject = Effect.fnUntraced(function* (
  db: Database,
  asker: Asker,
  project: string,
) {
  const action: ProjectAction = { organization: ["delete"] };
  const gone = yield* Effect.promise(() =>
    db
      .delete(projects)
      .where(and(eq(projects.id, project), allowed(db, asker, project, action)))
      .returning({ id: projects.id }),
  );
  if (gone.length === 0) yield* refusal(db, asker, project, action);
});

/** Puts someone in a project, or gives them another role. Never its owner. */
export const putPerson = Effect.fnUntraced(function* (
  db: Database,
  asker: Asker,
  project: string,
  { id: person, image, name, role }: NewPerson,
) {
  const action: ProjectAction = { member: ["create", "update"] };
  const people = alias(projectMembers, "people");
  const isIn = and(eq(people.projectId, project), eq(people.personId, person));
  const put = yield* Effect.promise(() =>
    db
      .insert(projectMembers)
      .select(
        db
          .select({
            projectId: projects.id,
            personId: sql`${person}`.as("person_id"),
            name: sql`${name}`.as("name"),
            image: sql`${image}`.as("image"),
            role: sql`${role}`.as("role"),
            joinedAt: sql`unixepoch()`.as("joined_at"),
          })
          .from(projects)
          .where(
            and(
              eq(projects.id, project),
              allowed(db, asker, project, action),
              or(
                exists(
                  db
                    .select({ one: sql`1` })
                    .from(people)
                    .where(isIn),
                ),
                lt(
                  sql`(select count(*) from ${projectMembers} as inside
                    where inside.project_id = ${project})`,
                  MostPeople,
                ),
              ),
            ),
          ),
      )
      .onConflictDoUpdate({
        target: [projectMembers.projectId, projectMembers.personId],
        set: { name, image, role },
        setWhere: ne(projectMembers.role, "owner"),
      })
      .returning({ id: projectMembers.personId }),
  );
  if (put.length > 0) return;
  yield* refusal(db, asker, project, action);
  // They may, so it is about the person: the owner is who asks.
  if (person === asker.person) return yield* new NotAllowedInProject();
  return yield* new TooMany();
});

/** Another role for someone who is in the project. Never for its owner. */
export const changeRole = Effect.fnUntraced(function* (
  db: Database,
  asker: Asker,
  project: string,
  person: string,
  role: GivenRole,
) {
  const action: ProjectAction = { member: ["update"] };
  const changed = yield* Effect.promise(() =>
    db
      .update(projectMembers)
      .set({ role })
      .where(
        and(
          eq(projectMembers.projectId, project),
          eq(projectMembers.personId, person),
          ne(projectMembers.role, "owner"),
          allowed(db, asker, project, action),
        ),
      )
      .returning({ id: projectMembers.personId }),
  );
  if (changed.length > 0) return;
  yield* refusal(db, asker, project, action);
  // They may, so it is about the person: the owner is who asks.
  if (person === asker.person) return yield* new NotAllowedInProject();
  return yield* new PersonNotFound();
});

/** The owner takes anyone else out, and everyone else can leave. */
export const removePerson = Effect.fnUntraced(function* (
  db: Database,
  asker: Asker,
  project: string,
  person: string,
) {
  const action: ProjectAction = { member: ["delete"] };
  // Whoever may look can leave.
  const leaving: ProjectAction = { file: ["read"] };
  const isLeaving = person === asker.person;
  const gone = yield* Effect.promise(() =>
    db
      .delete(projectMembers)
      .where(
        and(
          eq(projectMembers.projectId, project),
          eq(projectMembers.personId, person),
          ne(projectMembers.role, "owner"),
          or(
            allowed(db, asker, project, action),
            isLeaving ? allowed(db, asker, project, leaving) : undefined,
          ),
        ),
      )
      .returning({ id: projectMembers.personId }),
  );
  if (gone.length > 0) return;
  yield* refusal(db, asker, project, action);
  if (isLeaving) return yield* new NotAllowedInProject();
  return yield* new PersonNotFound();
});
