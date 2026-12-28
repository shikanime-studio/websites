import type {
  GivenRole,
  ProjectAction,
} from "@shikanime-studio/app/access/project-roles";
import type {
  NewProject,
  Project,
  ProjectWithPeople,
} from "@shikanime-studio/app/access/projects";
import type { SQL } from "drizzle-orm";
import type { DrizzleD1Database } from "drizzle-orm/d1";
import type { Schema } from "../../schema";
import type { ProjectAuth } from "./project-auth";
import {
  mayInProject,
  rolesThatMay,
} from "@shikanime-studio/app/access/project-roles";
import {
  NotAllowedInProject,
  PersonNotFound,
  ProjectNotFound,
  TooMany,
} from "@shikanime-studio/app/access/projects";
import { and, asc, eq, exists, inArray, ne, or, sql } from "drizzle-orm";
import { alias } from "drizzle-orm/sqlite-core";
import { Effect } from "effect";
import { oauthConsents, projectMembers, projects, users } from "../../schema";
import { codeOf } from "./project-auth";

/**
 * The projects of someone, for the pages of Accounts and for the other apps.
 *
 * Better Auth keeps them. What it does for who is signed in to Accounts can't
 * be asked by an app, which has a token instead, so the rules are here once for
 * both. Each change says in its own statement who may do it: nobody can lose
 * the right between the question and the change.
 */

export interface ProjectStore {
  readonly db: DrizzleD1Database<Schema>;
  readonly auth: ProjectAuth;
}

/** Who asks. */
export interface Asker {
  /** The person, by their id. */
  readonly person: string;
  /** The app that may only reach what it made, or null for all of them. */
  readonly app: string | null;
}

const me = alias(projectMembers, "me");
const owner = alias(projectMembers, "owner");

/** What this app may reach at all. */
const reached = ({ app }: Asker): SQL | undefined =>
  app === null ? undefined : eq(projects.madeWith, app);

/** What everyone in a project is told about it. */
const mine = ({ db }: ProjectStore, asker: Asker, which?: SQL) =>
  db
    .select({
      id: projects.id,
      name: projects.name,
      role: me.role,
      owner: { id: users.id, name: users.name },
    })
    .from(projects)
    .innerJoin(
      me,
      and(eq(me.projectId, projects.id), eq(me.userId, asker.person)),
    )
    .innerJoin(
      owner,
      and(eq(owner.projectId, projects.id), eq(owner.role, "owner")),
    )
    .innerJoin(users, eq(users.id, owner.userId))
    .where(and(reached(asker), which));

/** Inside a statement: this project is reached, and the role allows it. */
const allowed = (
  { db }: ProjectStore,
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
          eq(me.userId, asker.person),
          inArray(me.role, rolesThatMay(action)),
          reached(asker),
        ),
      ),
  );

const find = Effect.fnUntraced(function* (
  store: ProjectStore,
  asker: Asker,
  project: string,
) {
  const [found] = yield* Effect.promise(() =>
    mine(store, asker, eq(projects.id, project)).limit(1),
  );
  return found ?? (yield* new ProjectNotFound());
});

/** Why nothing changed: no such project, or not with this role. */
const refusal = Effect.fnUntraced(function* (
  store: ProjectStore,
  asker: Asker,
  project: string,
  action: ProjectAction,
) {
  const { role } = yield* find(store, asker, project);
  if (!mayInProject(role, action)) return yield* new NotAllowedInProject();
});

export const listProjects = (
  store: ProjectStore,
  asker: Asker,
): Effect.Effect<Project[]> =>
  Effect.promise(() =>
    mine(store, asker).orderBy(asc(projects.name), asc(projects.id)),
  );

export const getProject = Effect.fnUntraced(function* (
  store: ProjectStore,
  asker: Asker,
  project: string,
) {
  const found = yield* find(store, asker, project);
  const people = yield* Effect.promise(() =>
    store.db
      .select({
        id: users.id,
        name: users.name,
        image: users.image,
        role: projectMembers.role,
      })
      .from(projectMembers)
      .innerJoin(users, eq(users.id, projectMembers.userId))
      .where(eq(projectMembers.projectId, project))
      .orderBy(
        sql`${projectMembers.role} <> 'owner'`,
        asc(users.name),
        asc(users.id),
      ),
  );
  return { ...found, people } satisfies ProjectWithPeople;
});

/** With the id of a project that they made already, it is that project. */
export const makeProject = Effect.fnUntraced(function* (
  store: ProjectStore,
  asker: Asker,
  { id = crypto.randomUUID(), name }: NewProject,
) {
  const action: ProjectAction = { organization: ["update"] };
  yield* Effect.tryPromise({
    try: () =>
      store.auth.api.createOrganization({
        body: {
          name: name.trim(),
          slug: id,
          userId: asker.person,
          ...(asker.app !== null && { madeWith: asker.app }),
        },
      }),
    catch: (error) => error,
  }).pipe(
    Effect.catch(
      (error): Effect.Effect<unknown, NotAllowedInProject | TooMany> => {
        switch (codeOf(error)) {
          case "ORGANIZATION_ALREADY_EXISTS":
            return refusal(store, asker, id, action).pipe(
              // Of someone else, who is not to be told about it.
              Effect.mapError(() => new NotAllowedInProject()),
            );
          case "YOU_HAVE_REACHED_THE_MAXIMUM_NUMBER_OF_ORGANIZATIONS":
            return new TooMany();
          default:
            return Effect.die(error);
        }
      },
    ),
  );
  return yield* Effect.orDie(find(store, asker, id));
});

export const renameProject = Effect.fnUntraced(function* (
  store: ProjectStore,
  asker: Asker,
  project: string,
  name: string,
) {
  const action: ProjectAction = { organization: ["update"] };
  const { meta } = yield* Effect.promise(() =>
    store.db
      .update(projects)
      .set({ name: name.trim() })
      .where(
        and(eq(projects.id, project), allowed(store, asker, project, action)),
      )
      .run(),
  );
  if (meta.changes === 0) yield* refusal(store, asker, project, action);
});

/** For everyone in it. Its people and invitations go with it. */
export const deleteProject = Effect.fnUntraced(function* (
  store: ProjectStore,
  asker: Asker,
  project: string,
) {
  const action: ProjectAction = { organization: ["delete"] };
  const gone = yield* Effect.promise(() =>
    store.db
      .delete(projects)
      .where(
        and(eq(projects.id, project), allowed(store, asker, project, action)),
      )
      .returning({ id: projects.id }),
  );
  if (gone.length === 0) yield* refusal(store, asker, project, action);
});

type ChangeError =
  | NotAllowedInProject
  | PersonNotFound
  | ProjectNotFound
  | TooMany;

/** Another role for someone who is in the project. Never for its owner. */
export const changeRole = Effect.fnUntraced(function* (
  store: ProjectStore,
  asker: Asker,
  project: string,
  person: string,
  role: GivenRole,
) {
  const action: ProjectAction = { member: ["update"] };
  const changed = yield* Effect.promise(() =>
    store.db
      .update(projectMembers)
      .set({ role })
      .where(
        and(
          eq(projectMembers.projectId, project),
          eq(projectMembers.userId, person),
          ne(projectMembers.role, "owner"),
          allowed(store, asker, project, action),
        ),
      )
      .returning({ id: projectMembers.id }),
  );
  if (changed.length > 0) return;
  yield* refusal(store, asker, project, action);
  // They may, so it is about the person: the owner is who asks.
  if (person === asker.person) return yield* new NotAllowedInProject();
  return yield* new PersonNotFound();
});

/**
 * Puts someone in a project without asking them, which only an app can do, and
 * only with people who use it: there they said that they take part.
 */
export const putInProject = Effect.fnUntraced(function* (
  store: ProjectStore,
  asker: Asker & { readonly app: string },
  project: string,
  person: string,
  role: GivenRole,
) {
  const put = changeRole(store, asker, project, person, role);
  yield* put.pipe(
    Effect.catchTag("PersonNotFound", (notFound) =>
      Effect.gen(function* () {
        const [known] = yield* Effect.promise(() =>
          store.db
            .select({ id: oauthConsents.id })
            .from(oauthConsents)
            .where(
              and(
                eq(oauthConsents.userId, person),
                eq(oauthConsents.clientId, asker.app),
              ),
            )
            .limit(1),
        );
        if (!known) return yield* notFound;
        yield* Effect.tryPromise({
          try: () =>
            store.auth.api.addMember({
              body: { userId: person, organizationId: project, role },
            }),
          catch: (error) => error,
        }).pipe(
          Effect.catch((error): Effect.Effect<unknown, ChangeError> => {
            switch (codeOf(error)) {
              // Someone else was faster.
              case "USER_IS_ALREADY_A_MEMBER_OF_THIS_ORGANIZATION":
                return put;
              case "ORGANIZATION_MEMBERSHIP_LIMIT_REACHED":
                return new TooMany();
              case "ORGANIZATION_NOT_FOUND":
                return new ProjectNotFound();
              default:
                return Effect.die(error);
            }
          }),
        );
      }),
    ),
  );
});

/** The owner takes anyone else out, and everyone else can leave. */
export const removePerson = Effect.fnUntraced(function* (
  store: ProjectStore,
  asker: Asker,
  project: string,
  person: string,
) {
  const action: ProjectAction = { member: ["delete"] };
  // Whoever may look can leave.
  const leaving: ProjectAction = { file: ["read"] };
  const isLeaving = person === asker.person;
  const gone = yield* Effect.promise(() =>
    store.db
      .delete(projectMembers)
      .where(
        and(
          eq(projectMembers.projectId, project),
          eq(projectMembers.userId, person),
          ne(projectMembers.role, "owner"),
          or(
            allowed(store, asker, project, action),
            isLeaving ? allowed(store, asker, project, leaving) : undefined,
          ),
        ),
      )
      .returning({ id: projectMembers.id }),
  );
  if (gone.length > 0) return;
  yield* refusal(store, asker, project, action);
  if (isLeaving) return yield* new NotAllowedInProject();
  return yield* new PersonNotFound();
});
