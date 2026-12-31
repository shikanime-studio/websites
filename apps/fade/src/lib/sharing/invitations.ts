import type {
  GivenRole,
  ProjectAction,
} from "@shikanime-studio/fade-sdk/roles";
import type { Asker, Database } from "./shared-projects";
import {
  AlreadyInProject,
  InvitationNotFound,
} from "@shikanime-studio/fade-sdk/contract";
import { TooMany } from "@shikanime-studio/fade-sdk/project";
import { and, asc, desc, eq, exists, gt, lt, lte, sql } from "drizzle-orm";
import { Effect } from "effect";
import {
  accounts,
  projectInvitations,
  projectMembers,
  projects,
  shootPeople,
  users,
} from "../../schema";
import { allowed, MostPeople, MostProjects, refusal } from "./shared-projects";

/**
 * Invitations to a project. One is for an address, and only who signs in with
 * it finds it: there is no link that someone else could use.
 */

/** Someone signed in to Fade: `user` is their id here. */
export interface Guest extends Asker {
  readonly user: string;
}

/** The most invitations of one project that wait for an answer. */
const MostInvitations = 100;
const InvitationMs = 14 * 24 * 60 * 60 * 1000;

const open = () => gt(projectInvitations.expiresAt, new Date());

/** Inside a statement: it is for them, and their address was checked. */
const isFor = (db: Database, { user }: Guest) =>
  exists(
    db
      .select({ one: sql`1` })
      .from(users)
      .where(
        and(
          eq(users.id, user),
          eq(users.emailVerified, true),
          eq(sql`lower(${users.email})`, projectInvitations.email),
        ),
      ),
  );

/** Who of the project signs in with this address, by their id in Accounts. */
export const memberWith = async (
  db: Database,
  project: string,
  email: string,
): Promise<string | null> => {
  const [found] = await db
    .select({ person: projectMembers.personId })
    .from(projectMembers)
    .innerJoin(
      accounts,
      and(
        eq(accounts.providerId, "accounts"),
        eq(accounts.accountId, projectMembers.personId),
      ),
    )
    .innerJoin(users, eq(users.id, accounts.userId))
    .where(
      and(
        eq(projectMembers.projectId, project),
        eq(sql`lower(${users.email})`, email.toLowerCase()),
      ),
    )
    .limit(1);
  return found?.person ?? null;
};

/**
 * An invitation again, for the same address, takes the place of the first. Says
 * which one waits for them.
 */
export const invite = Effect.fnUntraced(function* (
  db: Database,
  guest: Guest,
  project: string,
  invited: { readonly email: string; readonly role: GivenRole },
) {
  const action: ProjectAction = { invitation: ["create"] };
  yield* refusal(db, guest, project, action);
  const email = invited.email.toLowerCase();
  const inside = yield* Effect.promise(() => memberWith(db, project, email));
  if (inside !== null) {
    return yield* new AlreadyInProject();
  }
  const now = Date.now();
  const seconds = (at: number) => Math.floor(at / 1000);
  const [, made] = yield* Effect.promise(() =>
    db.batch([
      db
        .delete(projectInvitations)
        .where(
          and(
            eq(projectInvitations.projectId, project),
            lte(projectInvitations.expiresAt, new Date(now)),
          ),
        ),
      db
        .insert(projectInvitations)
        .select(
          db
            .select({
              id: sql`${crypto.randomUUID()}`.as("id"),
              projectId: projects.id,
              email: sql`${email}`.as("email"),
              role: sql`${invited.role}`.as("role"),
              invitedBy: sql`${guest.user}`.as("invited_by"),
              createdAt: sql`${seconds(now)}`.as("created_at"),
              expiresAt: sql`${seconds(now + InvitationMs)}`.as("expires_at"),
            })
            .from(projects)
            .where(
              and(
                eq(projects.id, project),
                allowed(db, guest, project, action),
                lt(
                  sql`(select count(*) from ${projectInvitations} as waiting
                    where waiting.project_id = ${project}
                      and waiting.email <> ${email})`,
                  MostInvitations,
                ),
              ),
            ),
        )
        .onConflictDoUpdate({
          target: [projectInvitations.projectId, projectInvitations.email],
          set: {
            id: sql`excluded.id`,
            role: sql`excluded.role`,
            invitedBy: sql`excluded.invited_by`,
            createdAt: sql`excluded.created_at`,
            expiresAt: sql`excluded.expires_at`,
          },
        })
        .returning({ id: projectInvitations.id }),
    ]),
  );
  if (made[0]) return made[0].id;
  yield* refusal(db, guest, project, action);
  return yield* new TooMany();
});

/** Who has not answered yet. Only for who may invite. */
export const listInvited = (db: Database, asker: Asker, project: string) =>
  Effect.promise(() =>
    db
      .select({
        id: projectInvitations.id,
        email: projectInvitations.email,
        role: projectInvitations.role,
      })
      .from(projectInvitations)
      .where(
        and(
          eq(projectInvitations.projectId, project),
          open(),
          allowed(db, asker, project, { invitation: ["create"] }),
        ),
      )
      .orderBy(asc(projectInvitations.email)),
  );

export const cancelInvitation = Effect.fnUntraced(function* (
  db: Database,
  asker: Asker,
  invitation: string,
) {
  const [found] = yield* Effect.promise(() =>
    db
      .select({ project: projectInvitations.projectId })
      .from(projectInvitations)
      .where(eq(projectInvitations.id, invitation)),
  );
  const gone = found
    ? yield* Effect.promise(() =>
        db
          .delete(projectInvitations)
          .where(
            and(
              eq(projectInvitations.id, invitation),
              allowed(db, asker, found.project, { invitation: ["cancel"] }),
            ),
          )
          .returning({ id: projectInvitations.id }),
      )
    : [];
  if (gone.length === 0) return yield* new InvitationNotFound();
});

/** What someone was invited to, once their address was checked. */
export const listInvitations = (db: Database, guest: Guest) =>
  Effect.promise(() =>
    db
      .select({
        id: projectInvitations.id,
        project: projects.name,
        role: projectInvitations.role,
        inviter: users.name,
      })
      .from(projectInvitations)
      .innerJoin(projects, eq(projects.id, projectInvitations.projectId))
      .innerJoin(users, eq(users.id, projectInvitations.invitedBy))
      .where(and(open(), isFor(db, guest)))
      .orderBy(desc(projectInvitations.createdAt), asc(projectInvitations.id)),
  );

const mineAndOpen = (db: Database, guest: Guest, invitation: string) =>
  and(eq(projectInvitations.id, invitation), open(), isFor(db, guest));

export const declineInvitation = Effect.fnUntraced(function* (
  db: Database,
  guest: Guest,
  invitation: string,
) {
  const gone = yield* Effect.promise(() =>
    db
      .delete(projectInvitations)
      .where(mineAndOpen(db, guest, invitation))
      .returning({ id: projectInvitations.id }),
  );
  if (gone.length === 0) return yield* new InvitationNotFound();
});

/** Puts them in the project and removes the invitation, or does neither. */
export const acceptInvitation = Effect.fnUntraced(function* (
  db: Database,
  guest: Guest,
  invitation: string,
) {
  const isMine = mineAndOpen(db, guest, invitation);
  /** Whoever finds no room is not in it, and is still invited. */
  const isInside = exists(
    db
      .select({ one: sql`1` })
      .from(projectMembers)
      .where(
        and(
          eq(projectMembers.projectId, projectInvitations.projectId),
          eq(projectMembers.personId, guest.person),
        ),
      ),
  );
  const [, , gone] = yield* Effect.promise(() =>
    db.batch([
      db
        .insert(projectMembers)
        .select(
          db
            .select({
              projectId: projectInvitations.projectId,
              personId: sql`${guest.person}`.as("person_id"),
              name: users.name,
              image: users.image,
              role: sql`${projectInvitations.role}`.as("role"),
              joinedAt: sql`unixepoch()`.as("joined_at"),
            })
            .from(projectInvitations)
            .innerJoin(users, eq(users.id, guest.user))
            .where(
              and(
                isMine,
                lt(
                  sql`(select count(*) from ${projectMembers} as inside
                    where inside.project_id = ${projectInvitations.projectId})`,
                  MostPeople,
                ),
                lt(
                  sql`(select count(*) from ${projectMembers} as inside
                    where inside.person_id = ${guest.person})`,
                  MostProjects,
                ),
              ),
            ),
        )
        .onConflictDoNothing(),
      // While the invitation is there: it says who of the shoot they are.
      db
        .update(shootPeople)
        .set({ personId: guest.person })
        .where(
          exists(
            db
              .select({ one: sql`1` })
              .from(projectInvitations)
              .where(
                and(
                  isMine,
                  isInside,
                  eq(projectInvitations.id, shootPeople.invitationId),
                ),
              ),
          ),
        ),
      db
        .delete(projectInvitations)
        .where(and(isMine, isInside))
        .returning({ id: projectInvitations.id }),
    ]),
  );
  if (gone.length > 0) return;
  // It still waits when there was no room.
  const waiting = yield* listInvitations(db, guest);
  if (waiting.some(({ id }) => id === invitation)) return yield* new TooMany();
  return yield* new InvitationNotFound();
});
