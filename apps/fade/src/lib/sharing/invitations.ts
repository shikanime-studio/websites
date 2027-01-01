import type {
  GivenRole,
  ProjectAction,
} from "@shikanime-studio/fade-sdk/roles";
import type { Database } from "@shikanime-studio/platform";
import type { SharingPolicy } from "../policy";
import type { Asker } from "./shared-projects";
import {
  AlreadyInProject,
  InvitationNotFound,
} from "@shikanime-studio/fade-sdk/contract";
import { TooMany } from "@shikanime-studio/fade-sdk/project";
import { and, asc, desc, eq, exists, gt, lt, lte, sql } from "drizzle-orm";
import { Duration, Effect } from "effect";
import {
  accounts,
  projectInvitations,
  projectMembers,
  projects,
  users,
} from "../../schema";
import { allowed, refusal } from "./shared-projects";

/**
 * Invitations to a project. One is for an address, and only who signs in with
 * it finds it: there is no link that someone else could use.
 */

/** Someone signed in to Fade: `user` is their id here. */
export interface Guest extends Asker {
  readonly user: string;
}

type InvitingPolicy = Pick<SharingPolicy, "mostInvitations" | "invitedFor">;
type JoiningPolicy = Pick<SharingPolicy, "mostPeople" | "mostProjects">;

const open = () => gt(projectInvitations.expiresAt, new Date());

/** Inside a statement: it is for them, and their address was checked. */
const isFor = (db: Database.Db, { user }: Guest) =>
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

/** Who signs in with this address is in the project already. */
const isIn = async (db: Database.Db, project: string, email: string) => {
  const found = await db
    .select({ one: sql`1` })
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
        eq(sql`lower(${users.email})`, email),
      ),
    )
    .limit(1);
  return found.length > 0;
};

/** What someone is invited to, by whom, and when. */
interface Inviting {
  readonly guest: Guest;
  readonly project: string;
  readonly email: string;
  readonly role: GivenRole;
  readonly now: number;
  readonly policy: InvitingPolicy;
}

const mayInvite: ProjectAction = { invitation: ["create"] };
const seconds = (at: number) => Math.floor(at / 1000);

const dropExpired = (db: Database.Db, { project, now }: Inviting) =>
  db
    .delete(projectInvitations)
    .where(
      and(
        eq(projectInvitations.projectId, project),
        lte(projectInvitations.expiresAt, new Date(now)),
      ),
    );

/** Whether they may, and there are not too many for others already. */
const hasRoomFor = (
  db: Database.Db,
  { guest, project, email, policy }: Inviting,
) =>
  and(
    eq(projects.id, project),
    allowed(db, guest, project, mayInvite),
    lt(
      sql`(select count(*) from ${projectInvitations} as waiting
        where waiting.project_id = ${project}
          and waiting.email <> ${email})`,
      policy.mostInvitations,
    ),
  );

const insertInvitation = (db: Database.Db, inviting: Inviting) => {
  const { guest, email, role, now, policy } = inviting;
  const until = now + Duration.toMillis(policy.invitedFor);
  return db
    .insert(projectInvitations)
    .select(
      db
        .select({
          id: sql`${crypto.randomUUID()}`.as("id"),
          projectId: projects.id,
          email: sql`${email}`.as("email"),
          role: sql`${role}`.as("role"),
          invitedBy: sql`${guest.user}`.as("invited_by"),
          createdAt: sql`${seconds(now)}`.as("created_at"),
          expiresAt: sql`${seconds(until)}`.as("expires_at"),
        })
        .from(projects)
        .where(hasRoomFor(db, inviting)),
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
    .returning({ id: projectInvitations.id });
};

/** An invitation again, for the same address, takes the place of the first. */
export const invite = Effect.fnUntraced(function* (
  db: Database.Db,
  guest: Guest,
  project: string,
  invited: { readonly email: string; readonly role: GivenRole },
  policy: InvitingPolicy,
) {
  yield* refusal(db, guest, project, mayInvite);
  const email = invited.email.toLowerCase();
  if (yield* Effect.promise(() => isIn(db, project, email))) {
    return yield* new AlreadyInProject();
  }
  const { role } = invited;
  const inviting = { guest, project, email, role, now: Date.now(), policy };
  const [, made] = yield* Effect.promise(() =>
    db.batch([dropExpired(db, inviting), insertInvitation(db, inviting)]),
  );
  if (made.length > 0) return;
  yield* refusal(db, guest, project, mayInvite);
  return yield* new TooMany();
});

/** Who has not answered yet. Only for who may invite. */
export const listInvited = (db: Database.Db, asker: Asker, project: string) =>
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
  db: Database.Db,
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
export const listInvitations = (db: Database.Db, guest: Guest) =>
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

const mineAndOpen = (db: Database.Db, guest: Guest, invitation: string) =>
  and(eq(projectInvitations.id, invitation), open(), isFor(db, guest));

export const declineInvitation = Effect.fnUntraced(function* (
  db: Database.Db,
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

/** Puts them in the project, if there is room in it and for them. */
const joinInvited = (
  db: Database.Db,
  guest: Guest,
  invitation: string,
  { mostPeople, mostProjects }: JoiningPolicy,
) =>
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
            mineAndOpen(db, guest, invitation),
            lt(
              sql`(select count(*) from ${projectMembers} as inside
                where inside.project_id = ${projectInvitations.projectId})`,
              mostPeople,
            ),
            lt(
              sql`(select count(*) from ${projectMembers} as inside
                where inside.person_id = ${guest.person})`,
              mostProjects,
            ),
          ),
        ),
    )
    .onConflictDoNothing();

/** Removes the invitation, once they are in the project. */
const removeAccepted = (db: Database.Db, guest: Guest, invitation: string) => {
  const membership = db
    .select({ one: sql`1` })
    .from(projectMembers)
    .where(
      and(
        eq(projectMembers.projectId, projectInvitations.projectId),
        eq(projectMembers.personId, guest.person),
      ),
    );
  return db
    .delete(projectInvitations)
    .where(and(mineAndOpen(db, guest, invitation), exists(membership)))
    .returning({ id: projectInvitations.id });
};

/** Puts them in the project and removes the invitation, or does neither. */
export const acceptInvitation = Effect.fnUntraced(function* (
  db: Database.Db,
  guest: Guest,
  invitation: string,
  policy: JoiningPolicy,
) {
  const [, gone] = yield* Effect.promise(() =>
    db.batch([
      joinInvited(db, guest, invitation, policy),
      removeAccepted(db, guest, invitation),
    ]),
  );
  if (gone.length > 0) return;
  // It still waits when there was no room.
  const waiting = yield* listInvitations(db, guest);
  if (waiting.some(({ id }) => id === invitation)) return yield* new TooMany();
  return yield* new InvitationNotFound();
});
