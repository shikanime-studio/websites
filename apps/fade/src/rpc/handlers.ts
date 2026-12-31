import { FadeRpcs } from "@shikanime-studio/fade-sdk/contract";
import { CurrentUser } from "@shikanime-studio/sdk/session";
import { and, eq } from "drizzle-orm";
import { Effect } from "effect";
import { createAuth } from "../lib/auth";
import { BOITES_SITE } from "../lib/config";
import { decided } from "../lib/decided";
import { adminOnly, isAdmin } from "../lib/market/admins";
import {
  acceptVersion,
  countAdded,
  dismissReports,
  leaveMarket,
  listMarket,
  listSent,
  listToReview,
  openModule,
  reportModule,
  resumeModule,
  returnVersion,
  stopModule,
} from "../lib/market/market-store";
import { sendVersion } from "../lib/market/send-version";
import { openPicture } from "../lib/market/version-pictures";
import { filesPolicy, marketPolicy, sharingPolicy } from "../lib/policy";
import { openFiles } from "../lib/project-files/server";
import {
  acceptInvitation,
  cancelInvitation,
  declineInvitation,
  invite,
  listInvitations,
  listInvited,
} from "../lib/sharing/invitations";
import {
  changeRole,
  deleteProject,
  getProject,
  listWithPeople,
  makeProject,
  removePerson,
  renameProject,
} from "../lib/sharing/shared-projects";
import { openDatabase } from "../platform";
import { accounts } from "../schema";

/** Who asks, by their id in Accounts too. */
const asking = Effect.gen(function* () {
  const { id: user, image, name } = yield* CurrentUser;
  const db = openDatabase();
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
  return { db, who: { user, name, image, person: account.person } };
});

/** The same for what only an admin of the studio does. */
const admin = Effect.tap(asking, ({ who }) => adminOnly(who.person));

export const handlersLayer = FadeRpcs.toLayer({
  listProjects: () =>
    Effect.flatMap(asking, ({ db, who }) => listWithPeople(db, who)),
  getProject: ({ project }) =>
    Effect.gen(function* () {
      const { db, who } = yield* asking;
      return {
        ...(yield* getProject(db, who, project)),
        invited: yield* listInvited(db, who, project),
        you: who.person,
      };
    }),
  openFiles: ({ project }) =>
    Effect.flatMap(asking, ({ db, who }) =>
      Effect.flatMap(decided(filesPolicy), (policy) =>
        openFiles(
          { db, auth: createAuth, site: BOITES_SITE, ...policy },
          who,
          project,
        ),
      ),
    ),
  makeProject: (made) =>
    Effect.gen(function* () {
      const { db, who } = yield* asking;
      return yield* makeProject(db, who, made, yield* decided(sharingPolicy));
    }),
  renameProject: ({ project, name }) =>
    Effect.flatMap(asking, ({ db, who }) =>
      renameProject(db, who, project, name),
    ),
  deleteProject: ({ project }) =>
    Effect.flatMap(asking, ({ db, who }) => deleteProject(db, who, project)),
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
    Effect.gen(function* () {
      const { db, who } = yield* asking;
      const policy = yield* decided(sharingPolicy);
      return yield* invite(db, who, project, invited, policy);
    }),
  cancelInvitation: ({ invitation }) =>
    Effect.flatMap(asking, ({ db, who }) =>
      cancelInvitation(db, who, invitation),
    ),
  listInvitations: () =>
    Effect.flatMap(asking, ({ db, who }) => listInvitations(db, who)),
  acceptInvitation: ({ invitation }) =>
    Effect.gen(function* () {
      const { db, who } = yield* asking;
      const policy = yield* decided(sharingPolicy);
      return yield* acceptInvitation(db, who, invitation, policy);
    }),
  declineInvitation: ({ invitation }) =>
    Effect.flatMap(asking, ({ db, who }) =>
      declineInvitation(db, who, invitation),
    ),
  listMarket: () => listMarket(openDatabase()),
  openModule: ({ module }) => openModule(openDatabase(), module),
  openPicture: ({ picture }) => openPicture(openDatabase(), picture),
  countAdded: ({ module }) => countAdded(openDatabase(), module),
  sendModule: (version) =>
    Effect.gen(function* () {
      const { db, who } = yield* asking;
      const policy = yield* decided(marketPolicy);
      return yield* sendVersion(db, who.user, version, policy);
    }),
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
