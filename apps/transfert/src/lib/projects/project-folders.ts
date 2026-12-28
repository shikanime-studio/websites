import type { Project } from "@shikanime-studio/app/access/projects";
import type { NotConnected, ProjectFolder } from "@shikanime-studio/vfs/drive";
import type { DriveFiles, DriveSpace } from "../drive/drive-store";
import { mayInProject } from "@shikanime-studio/app/access/project-roles";
import { Denied, Unavailable } from "@shikanime-studio/vfs";
import { and, eq, sql } from "drizzle-orm";
import { Effect } from "effect";
import { accounts, users } from "../../schema";
import { hasDrive } from "../drive/drive-owner";
import { retireProjects } from "../drive/drive-store";

/**
 * The folders of projects. Accounts says who is in a project and what they may
 * do; the files are in the drive of who made it. So a project has a folder when
 * its owner has a drive, and its people need none.
 */

/** The projects of someone, and when Accounts was asked for them. */
export interface Known {
  readonly projects: readonly Project[];
  readonly askedAt: number;
}

/** `isFresh` asks Accounts, even when it was asked just before. */
export type ProjectsOf = (
  userId: string,
  options: { readonly isFresh: boolean },
) => Effect.Effect<Known, NotConnected | Unavailable>;

interface Folders extends DriveFiles {
  /** The addresses of who has a drive. */
  readonly owners: string | undefined;
  readonly projectsOf: ProjectsOf;
}

/** The people of these projects who made them and have a drive, as known here. */
const hostsOf = (
  { db, owners }: Pick<Folders, "db" | "owners">,
  projects: readonly Project[],
) =>
  Effect.map(
    Effect.tryPromise({
      try: () =>
        db
          .select({
            subject: accounts.accountId,
            id: users.id,
            email: users.email,
            emailVerified: users.emailVerified,
          })
          .from(accounts)
          .innerJoin(users, eq(users.id, accounts.userId))
          .where(
            and(
              eq(accounts.providerId, "accounts"),
              // As one value, since D1 takes 100 in a statement.
              sql`${accounts.accountId} in (select value from json_each(${JSON.stringify(
                projects.map(({ owner }) => owner.id),
              )}))`,
            ),
          ),
      catch: () => new Unavailable({ message: "The drive did not answer." }),
    }),
    (found) =>
      new Map(
        found
          .filter((user) => hasDrive(user, owners))
          .map(({ subject, id }) => [subject, id]),
      ),
  );

/** The folders that someone can open. */
export const foldersOf = Effect.fnUntraced(function* (
  store: Folders,
  userId: string,
) {
  const { projects, askedAt } = yield* store.projectsOf(userId, {
    isFresh: true,
  });
  const mine = projects.filter(({ role }) => role === "owner");
  // Here is where the drive hears that a project was deleted.
  yield* Effect.ignore(
    retireProjects(
      store,
      userId,
      mine.map(({ id }) => id),
      askedAt,
    ),
  );
  const hosts = yield* hostsOf(store, projects);
  return projects
    .filter(({ owner }) => hosts.has(owner.id))
    .map(({ id, name, owner, role }): ProjectFolder => ({
      id,
      name,
      owner: owner.name,
      isMine: role === "owner",
      canAdd: mayInProject(role, { file: ["add"] }),
    }));
});

/** The folder of one project, for someone who is in it now. */
export const spaceIn = Effect.fnUntraced(function* (
  store: Folders & { readonly quota: number },
  userId: string,
  id: string,
) {
  const { projects } = yield* store
    .projectsOf(userId, { isFresh: false })
    .pipe(Effect.catchTag("NotConnected", () => new Denied()));
  const project = projects.find((project) => project.id === id);
  if (!project || !mayInProject(project.role, { file: ["read"] })) {
    return yield* new Denied();
  }
  const hosts = yield* hostsOf(store, [project]);
  const host = hosts.get(project.owner.id);
  if (host === undefined) return yield* new Denied();
  return {
    id: host,
    quota: store.quota,
    project: {
      id,
      by: userId,
      mayAdd: mayInProject(project.role, { file: ["add"] }),
      mayChange: mayInProject(project.role, { file: ["change"] }),
    },
  } satisfies DriveSpace;
});
