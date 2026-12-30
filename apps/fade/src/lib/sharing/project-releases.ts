import type {
  ProjectRelease,
  SentRelease,
} from "@shikanime-studio/sdk/project-releases";
import type { ProjectAction } from "@shikanime-studio/sdk/project-roles";
import type { Asker, Database } from "./shared-projects";
import { TooMany } from "@shikanime-studio/sdk/projects";
import { and, desc, eq, gt, lt, lte, sql } from "drizzle-orm";
import { Clock, Effect } from "effect";
import { projectReleases, projects, users } from "../../schema";
import { allowed, findProject, known, refusal } from "./shared-projects";

/**
 * Which photos of a shared project were sent, for everyone in it. Who only
 * looks at a project sends nothing in its name.
 */

/** The most of one project whose links still work. */
export const MostReleases = 100;
const sending: ProjectAction = { file: ["add"] };

const seconds = (at: number) => Math.floor(at / 1000);

/** Sent again, it is the one that is there, under its newest name and end. */
export const keepRelease = Effect.fnUntraced(function* (
  db: Database,
  asker: Asker & { readonly name: string },
  project: string,
  { id, number, name, photos, expiresAt }: SentRelease,
) {
  const now = yield* Clock.currentTimeMillis;
  const [, kept] = yield* Effect.promise(() =>
    db.batch([
      db
        .delete(projectReleases)
        .where(
          and(
            eq(projectReleases.projectId, project),
            lte(projectReleases.expiresAt, new Date(now)),
          ),
        ),
      db
        .insert(projectReleases)
        .select(
          db
            .select({
              projectId: projects.id,
              transferId: sql`${id}`.as("transfer_id"),
              number: sql`${number}`.as("number"),
              name: sql`${name}`.as("name"),
              photoCount: sql`${photos}`.as("photo_count"),
              senderId: sql`${asker.person}`.as("sender_id"),
              senderName: sql`${asker.name}`.as("sender_name"),
              sentAt: sql`${seconds(now)}`.as("sent_at"),
              expiresAt: sql`${seconds(expiresAt)}`.as("expires_at"),
            })
            .from(projects)
            .where(
              and(
                eq(projects.id, project),
                allowed(db, asker, project, sending),
                lt(
                  sql`(select count(*) from ${projectReleases} as sent
                    where sent.project_id = ${project}
                      and sent.transfer_id <> ${id})`,
                  MostReleases,
                ),
              ),
            ),
        )
        .onConflictDoUpdate({
          target: [projectReleases.projectId, projectReleases.transferId],
          set: {
            name: sql`excluded.name`,
            expiresAt: sql`excluded.expires_at`,
          },
          // Of someone else, it stays as they said.
          setWhere: eq(projectReleases.senderId, asker.person),
        })
        .returning({ id: projectReleases.transferId }),
    ]),
  );
  if (kept.length > 0) return;
  yield* refusal(db, asker, project, sending);
  return yield* new TooMany();
});

/** What can still be had, the latest first. */
export const listReleases = Effect.fnUntraced(function* (
  db: Database,
  asker: Asker,
  project: string,
) {
  yield* findProject(db, asker, project);
  const now = yield* Clock.currentTimeMillis;
  const rows = yield* Effect.promise(() =>
    db
      .select({
        release: projectReleases,
        sender: sql<string>`coalesce(
          ${known(users.name, projectReleases.senderId)},
          ${projectReleases.senderName}
        )`,
      })
      .from(projectReleases)
      .where(
        and(
          eq(projectReleases.projectId, project),
          gt(projectReleases.expiresAt, new Date(now)),
        ),
      )
      .orderBy(
        desc(projectReleases.sentAt),
        desc(projectReleases.number),
        projectReleases.transferId,
      ),
  );
  return rows.map(({ release, sender }): ProjectRelease => ({
    id: release.transferId,
    number: release.number,
    name: release.name,
    photos: release.photoCount,
    expiresAt: release.expiresAt.getTime(),
    sentAt: release.sentAt.getTime(),
    sender: { id: release.senderId, name: sender },
  }));
});
