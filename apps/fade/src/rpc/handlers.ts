import { FadeRpcs } from "@shikanime-studio/fade-sdk/contract";
import { CurrentUser } from "@shikanime-studio/sdk/session";
import { and, eq } from "drizzle-orm";
import { Effect } from "effect";
import { createD1Database } from "../lib/db";
import { adminOnly, isAdmin } from "../lib/market/admins";
import {
  acceptVersion,
  countAdded,
  dismissReports,
  leaveMarket,
  listMarket,
  listSent,
  listToReview,
  reportModule,
  resumeModule,
  returnVersion,
  sendVersion,
  stopModule,
} from "../lib/market/market-store";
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
import {
  addToShoot,
  makeShoot,
  readShoot,
  removeFromShoot,
  setCharacters,
} from "../lib/sharing/shoots";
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

/** The same for what only an admin of the studio does. */
const admin = Effect.tap(asking, ({ who }) => adminOnly(who.person));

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
        shoot: yield* readShoot(db, project),
        you: who.person,
      };
    }),
  makeProject: (made) =>
    Effect.flatMap(asking, ({ db, who }) => makeProject(db, who, made)),
  makeShoot: (made) =>
    Effect.flatMap(asking, ({ db, who }) => makeShoot(db, who, made)),
  setCharacters: ({ project, characters }) =>
    Effect.flatMap(asking, ({ db, who }) =>
      setCharacters(db, who, project, characters),
    ),
  addToShoot: ({ project, person }) =>
    Effect.flatMap(asking, ({ db, who }) =>
      addToShoot(db, who, project, person),
    ),
  removeFromShoot: ({ project, person }) =>
    Effect.flatMap(asking, ({ db, who }) =>
      removeFromShoot(db, who, project, person),
    ),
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
    Effect.flatMap(asking, ({ db, who }) => Effect.asVoid(invite(db, who, project, invited))),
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
  listMarket: () => listMarket(createD1Database()),
  countAdded: ({ module }) => countAdded(createD1Database(), module),
  sendModule: (version) =>
    Effect.flatMap(asking, ({ db, who }) => sendVersion(db, who.user, version)),
  listSentModules: () =>
    Effect.flatMap(asking, ({ db, who }) => listSent(db, who.user)),
  leaveMarket: ({ module }) =>
    Effect.flatMap(asking, ({ db, who }) => leaveMarket(db, who.user, module)),
  reportModule: ({ module, reason }) =>
    Effect.flatMap(asking, ({ db, who }) =>
      reportModule(db, who.user, module, reason),
    ),
  mayReview: () => Effect.flatMap(asking, ({ who }) => isAdmin(who.person)),
  listToReview: () => Effect.flatMap(admin, ({ db }) => listToReview(db)),
  acceptModule: (seen) =>
    Effect.flatMap(admin, ({ db, who }) => acceptVersion(db, who.user, seen)),
  returnModule: ({ note, ...seen }) =>
    Effect.flatMap(admin, ({ db, who }) =>
      returnVersion(db, who.user, seen, note),
    ),
  stopModule: ({ module, reason }) =>
    Effect.flatMap(admin, ({ db, who }) =>
      stopModule(db, who.user, module, reason),
    ),
  resumeModule: ({ module }) =>
    Effect.flatMap(admin, ({ db }) => resumeModule(db, module)),
  dismissReports: ({ module }) =>
    Effect.flatMap(admin, ({ db }) => dismissReports(db, module)),
});
