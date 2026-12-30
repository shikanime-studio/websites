import { FadeRpcs } from "@shikanime-studio/fade-sdk/contract";
import { CurrentUser } from "@shikanime-studio/sdk/session";
import { and, eq } from "drizzle-orm";
import { Effect } from "effect";
import { createD1Database } from "../lib/db";
import {
  acceptInvitation,
  cancelInvitation,
  declineInvitation,
  invite,
  listInvitations,
  listInvited,
} from "../lib/sharing/invitations";
import { keepRelease, listReleases } from "../lib/sharing/project-releases";
import {
  changeRole,
  deleteProject,
  getProject,
  listProjects,
  makeProject,
  removePerson,
  renameProject,
} from "../lib/sharing/shared-projects";
import { accounts } from "../schema";

/** Who asks, by their id in Accounts too. Fade reaches all their projects. */
const asking = Effect.gen(function* () {
  const { id: user, image, name } = yield* CurrentUser;
  const db = createD1Database();
  const [account] = yield* Effect.promise(() =>
    db
      .select({ person: accounts.accountId })
      .from(accounts)
      .where(
        and(eq(accounts.userId, user), eq(accounts.providerId, "accounts")),
      )
      .limit(1),
  );
  // Nobody signs in to Fade in another way.
  if (!account) return yield* Effect.die("Nobody of Accounts");
  return { db, who: { user, name, image, person: account.person, app: null } };
});

export const handlersLayer = FadeRpcs.toLayer({
  listProjects: () =>
    Effect.flatMap(asking, ({ db, who }) => listProjects(db, who)),
  getProject: ({ project }) =>
    Effect.gen(function* () {
      const { db, who } = yield* asking;
      return {
        ...(yield* getProject(db, who, project)),
        invited: yield* listInvited(db, who, project),
        releases: yield* listReleases(db, who, project),
        you: who.person,
      };
    }),
  makeProject: (made) =>
    Effect.flatMap(asking, ({ db, who }) => makeProject(db, who, made)),
  renameProject: ({ project, name }) =>
    Effect.flatMap(asking, ({ db, who }) =>
      renameProject(db, who, project, name),
    ),
  deleteProject: ({ project }) =>
    Effect.flatMap(asking, ({ db, who }) => deleteProject(db, who, project)),
  keepRelease: ({ project, release }) =>
    Effect.flatMap(asking, ({ db, who }) =>
      keepRelease(db, who, project, release),
    ),
  changeRole: ({ project, person, role }) =>
    Effect.flatMap(asking, ({ db, who }) =>
      changeRole(db, who, project, person, role),
    ),
  removePerson: ({ project, person }) =>
    Effect.flatMap(asking, ({ db, who }) =>
      removePerson(db, who, project, person),
    ),
  leaveProject: ({ project }) =>
    Effect.flatMap(asking, ({ db, who }) =>
      removePerson(db, who, project, who.person),
    ),
  invite: ({ project, ...invited }) =>
    Effect.flatMap(asking, ({ db, who }) => invite(db, who, project, invited)),
  cancelInvitation: ({ invitation }) =>
    Effect.flatMap(asking, ({ db, who }) =>
      cancelInvitation(db, who, invitation),
    ),
  listInvitations: () =>
    Effect.flatMap(asking, ({ db, who }) => listInvitations(db, who)),
  acceptInvitation: ({ invitation }) =>
    Effect.flatMap(asking, ({ db, who }) =>
      acceptInvitation(db, who, invitation),
    ),
  declineInvitation: ({ invitation }) =>
    Effect.flatMap(asking, ({ db, who }) =>
      declineInvitation(db, who, invitation),
    ),
});
