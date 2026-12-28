import type { GivenRole } from "@shikanime-studio/app/access/project-roles";
import type { ProjectStore } from "./projects";
import { rolesThatMay } from "@shikanime-studio/app/access/project-roles";
import {
  NotAllowedInProject,
  ProjectNotFound,
  TooMany,
} from "@shikanime-studio/app/access/projects";
import { and, asc, desc, eq, exists, gt, inArray, sql } from "drizzle-orm";
import { Effect } from "effect";
import {
  projectInvitations,
  projectMembers,
  projects,
  users,
} from "../../schema";
import { codeOf } from "./project-auth";
import { AlreadyInProject, InvitationNotFound } from "./refusals";

/**
 * Invitations to a project. One is for an address, and only who signs in with
 * it finds it: there is no link that someone else could use.
 */

/** Who is signed in to Accounts, and the request that shows it. */
export interface Guest {
  readonly person: string;
  readonly headers: Headers;
}

const pending = () =>
  and(
    eq(projectInvitations.status, "pending"),
    gt(projectInvitations.expiresAt, new Date()),
  );

/** Asks Better Auth, and says what a refusal means here. */
const ask = <A, E>(
  request: () => Promise<A>,
  refusals: Readonly<Record<string, () => E>>,
): Effect.Effect<A, E> =>
  Effect.tryPromise({ try: request, catch: (error) => error }).pipe(
    Effect.catch((error) => {
      const code = codeOf(error) ?? "";
      const known = Object.hasOwn(refusals, code) ? refusals[code] : undefined;
      return known ? Effect.fail(known()) : Effect.die(error);
    }),
  );

const gone = () => new InvitationNotFound();

type NotInvited =
  | AlreadyInProject
  | NotAllowedInProject
  | ProjectNotFound
  | TooMany;

/** An invitation again, for the same address, takes the place of the first. */
export const invite = (
  { auth }: ProjectStore,
  { headers }: Guest,
  project: string,
  { email, role }: { readonly email: string; readonly role: GivenRole },
): Effect.Effect<void, NotInvited> =>
  Effect.asVoid(
    ask<unknown, NotInvited>(
      () =>
        auth.api.createInvitation({
          headers,
          body: { organizationId: project, email, role },
        }),
      {
        INVITATION_LIMIT_REACHED: () => new TooMany(),
        MEMBER_NOT_FOUND: () => new ProjectNotFound(),
        USER_IS_ALREADY_A_MEMBER_OF_THIS_ORGANIZATION: () =>
          new AlreadyInProject(),
        YOU_ARE_NOT_ALLOWED_TO_INVITE_USERS_TO_THIS_ORGANIZATION: () =>
          new NotAllowedInProject(),
      },
    ),
  );

/** Who has not answered yet. Only for who may invite. */
export const listInvited = (
  { db }: ProjectStore,
  { person }: Pick<Guest, "person">,
  project: string,
) =>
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
          pending(),
          exists(
            db
              .select({ one: sql`1` })
              .from(projectMembers)
              .where(
                and(
                  eq(projectMembers.projectId, project),
                  eq(projectMembers.userId, person),
                  inArray(
                    projectMembers.role,
                    rolesThatMay({ invitation: ["create"] }),
                  ),
                ),
              ),
          ),
        ),
      )
      .orderBy(asc(projectInvitations.email)),
  );

export const cancelInvitation = (
  { auth }: ProjectStore,
  { headers }: Guest,
  invitationId: string,
): Effect.Effect<void, InvitationNotFound> =>
  Effect.asVoid(
    ask(() => auth.api.cancelInvitation({ headers, body: { invitationId } }), {
      INVITATION_NOT_FOUND: gone,
      MEMBER_NOT_FOUND: gone,
      YOU_ARE_NOT_ALLOWED_TO_CANCEL_THIS_INVITATION: gone,
    }),
  );

/** What someone was invited to, once their address was checked. */
export const listInvitations = (
  { db }: ProjectStore,
  { person }: Pick<Guest, "person">,
) =>
  Effect.promise(() =>
    db
      .select({
        id: projectInvitations.id,
        project: projects.name,
        role: projectInvitations.role,
        inviter: sql<string>`(select name from ${users} as inviter
          where inviter.id = ${projectInvitations.inviterId})`,
      })
      .from(projectInvitations)
      .innerJoin(projects, eq(projects.id, projectInvitations.projectId))
      .innerJoin(
        users,
        and(
          eq(users.id, person),
          eq(users.emailVerified, true),
          eq(sql`lower(${users.email})`, projectInvitations.email),
        ),
      )
      .where(pending())
      .orderBy(desc(projectInvitations.createdAt)),
  );

export const answerInvitation = (
  { auth }: ProjectStore,
  { headers }: Guest,
  invitationId: string,
  isAccepted: boolean,
): Effect.Effect<void, InvitationNotFound | TooMany> => {
  const asked = { headers, body: { invitationId } };
  return Effect.asVoid(
    ask<unknown, InvitationNotFound | TooMany>(
      () =>
        isAccepted
          ? auth.api.acceptInvitation(asked)
          : auth.api.rejectInvitation(asked),
      {
        EMAIL_VERIFICATION_REQUIRED_BEFORE_ACCEPTING_OR_REJECTING_INVITATION:
          gone,
        INVITATION_NOT_FOUND: gone,
        ORGANIZATION_MEMBERSHIP_LIMIT_REACHED: () => new TooMany(),
        ORGANIZATION_NOT_FOUND: gone,
        YOU_ARE_NOT_THE_RECIPIENT_OF_THE_INVITATION: gone,
      },
    ),
  );
};
