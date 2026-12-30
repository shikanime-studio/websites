import type { SiteName } from "@shikanime-studio/app/site";
import { CurrentUser } from "@shikanime-studio/app/auth/session";
import { readEach } from "@shikanime-studio/app/read-each";
import { and, eq, isNull } from "drizzle-orm";
import { Clock, Effect, Schema } from "effect";
import { createAuth } from "../lib/auth";
import { createD1Database } from "../lib/db";
import { readEmailNews, setEmailNews } from "../lib/email/choice";
import { mailer } from "../lib/email/mailer";
import { readFindableSince, setFindable } from "../lib/people/people";
import {
  answerInvitation,
  cancelInvitation,
  invite,
  listInvitations,
  listInvited,
} from "../lib/projects/invitations";
import {
  changeRole,
  deleteProject,
  getProject,
  listProjects,
  makeProject,
  removePerson,
  renameProject,
} from "../lib/projects/projects";
import { forgetDevice, isKept, keepDevice } from "../lib/push/devices";
import { sender } from "../lib/push/sender";
import { may, roleOf } from "../lib/roles";
import {
  oauthAccessTokens,
  oauthClients,
  oauthConsents,
  oauthRefreshTokens,
  users,
} from "../schema";
import { group, NotAllowed } from "./contract";

/** The sign-in a call comes from. `SignedIn` has let it through already. */
const signIn = (headers: Readonly<Record<string, string>>) =>
  Effect.promise(() =>
    createAuth().api.getSession({
      headers: new Headers(Object.entries(headers)),
    }),
  ).pipe(
    Effect.flatMap((found) =>
      found
        ? Effect.succeed({
            userId: found.user.id,
            sessionId: found.session.id,
          })
        : Effect.die("Nobody is signed in"),
    ),
  );

/** D1 may hand JSON columns back as strings; never trust the shape. */
export const textsOf = readEach(Schema.String);

export const listAuthorizedClientsFor = async (userId: string) => {
  const db = createD1Database();
  const rows = await db
    .select({
      clientId: oauthConsents.clientId,
      name: oauthClients.name,
      scopes: oauthConsents.scopes,
      authorizedAt: oauthConsents.createdAt,
    })
    .from(oauthConsents)
    .innerJoin(oauthClients, eq(oauthClients.clientId, oauthConsents.clientId))
    .where(eq(oauthConsents.userId, userId));
  return rows.map((row) => ({
    clientId: row.clientId,
    name: row.name,
    scopes: textsOf(row.scopes),
    authorizedAt: row.authorizedAt ? row.authorizedAt.toISOString() : null,
  }));
};

/** What the studio's apps ask for, which the prompt says before the tap. */
const appScopes = ["openid", "profile", "email"];

/**
 * Remembers that someone let an app use their account, as the consent page
 * does. It is then listed with the others, and can be taken back.
 */
export const allowAppFor = async (
  app: SiteName,
  userId: string,
): Promise<void> => {
  // Accounts is no client of itself.
  if (app === "accounts") return;
  const db = createD1Database();
  const [known] = await db
    .select({ id: oauthConsents.id, scopes: oauthConsents.scopes })
    .from(oauthConsents)
    .where(
      and(
        eq(oauthConsents.userId, userId),
        eq(oauthConsents.clientId, app),
        isNull(oauthConsents.referenceId),
      ),
    );
  const now = new Date();
  if (known) {
    const scopes = [...new Set([...textsOf(known.scopes), ...appScopes])];
    await db
      .update(oauthConsents)
      .set({ scopes, updatedAt: now })
      .where(eq(oauthConsents.id, known.id));
    return;
  }
  await db.insert(oauthConsents).values({
    id: crypto.randomUUID(),
    clientId: app,
    userId,
    scopes: appScopes,
    createdAt: now,
    updatedAt: now,
  });
};

export const revokeClientAccessFor = async (
  clientId: string,
  userId: string,
): Promise<void> => {
  const db = createD1Database();
  await db
    .delete(oauthAccessTokens)
    .where(
      and(
        eq(oauthAccessTokens.userId, userId),
        eq(oauthAccessTokens.clientId, clientId),
      ),
    );
  await db
    .delete(oauthRefreshTokens)
    .where(
      and(
        eq(oauthRefreshTokens.userId, userId),
        eq(oauthRefreshTokens.clientId, clientId),
      ),
    );
  await db
    .delete(oauthConsents)
    .where(
      and(
        eq(oauthConsents.userId, userId),
        eq(oauthConsents.clientId, clientId),
      ),
    );
};

/** Asked of the database each time, so that a role taken back ends at once. */
const roleFor = async (userId: string) => {
  const [person] = await createD1Database()
    .select({ role: users.role })
    .from(users)
    .where(eq(users.id, userId));
  return roleOf(person?.role);
};

/** Goes on with whether they look after every app, or only their own. */
const lookingAfterApps = <A>(
  action: "list" | "switch",
  work: (userId: string, overseesAll: boolean) => Promise<A>,
) =>
  Effect.gen(function* () {
    const { id } = yield* CurrentUser;
    const role = yield* Effect.promise(() => roleFor(id));
    if (!may(role, "app", action)) return yield* new NotAllowed();
    return yield* Effect.promise(() => work(id, may(role, "app", "oversee")));
  });

const listAppsFor = async (userId: string, overseesAll: boolean) => {
  const rows = await createD1Database()
    .select({
      clientId: oauthClients.clientId,
      name: oauthClients.name,
      redirects: oauthClients.redirectUris,
      disabled: oauthClients.disabled,
      makerId: oauthClients.userId,
      maker: users.email,
    })
    .from(oauthClients)
    .leftJoin(users, eq(users.id, oauthClients.userId))
    .where(overseesAll ? undefined : eq(oauthClients.userId, userId))
    .orderBy(oauthClients.name);
  return rows.map(({ redirects, disabled, makerId, ...app }) => ({
    ...app,
    redirects: textsOf(redirects),
    isOwn: makerId === null ? overseesAll : makerId === userId,
    isOn: !disabled,
  }));
};

/** Whether there was such an app for them to switch. */
const switchAppFor = async (
  { clientId, isOn }: { clientId: string; isOn: boolean },
  userId: string,
  overseesAll: boolean,
): Promise<boolean> => {
  const switched = await createD1Database()
    .update(oauthClients)
    .set({ disabled: !isOn, updatedAt: new Date() })
    .where(
      and(
        eq(oauthClients.clientId, clientId),
        overseesAll ? undefined : eq(oauthClients.userId, userId),
      ),
    )
    .returning({ clientId: oauthClients.clientId });
  return switched.length > 0;
};

const store = () => ({ db: createD1Database(), auth: createAuth() });

/** Accounts itself reaches all projects of who asks. */
const asker = Effect.map(CurrentUser, ({ id }) => ({ person: id, app: null }));

/** Who asks, with the request that shows it: Better Auth looks for itself. */
const guest = (headers: Readonly<Record<string, string>>) =>
  Effect.map(CurrentUser, ({ id }) => ({
    person: id,
    headers: new Headers(Object.entries(headers)),
  }));

export const handlersLayer = group.toLayer({
  listAuthorizedClients: () =>
    Effect.flatMap(CurrentUser, ({ id }) =>
      Effect.promise(() => listAuthorizedClientsFor(id)),
    ),
  allowApp: ({ app }) =>
    Effect.flatMap(CurrentUser, ({ id }) =>
      Effect.promise(() => allowAppFor(app, id)),
    ),
  revokeClientAccess: ({ clientId }) =>
    Effect.flatMap(CurrentUser, ({ id }) =>
      Effect.promise(() => revokeClientAccessFor(clientId, id)),
    ),
  listApps: () => lookingAfterApps("list", listAppsFor),
  switchApp: (asked) =>
    lookingAfterApps("switch", (userId, overseesAll) =>
      switchAppFor(asked, userId, overseesAll),
    ).pipe(
      Effect.filterOrFail(
        (isSwitched) => isSwitched,
        () => new NotAllowed(),
      ),
      Effect.asVoid,
    ),
  findable: () =>
    Effect.flatMap(CurrentUser, ({ id }) =>
      Effect.map(
        readFindableSince(createD1Database(), id),
        (since) => since !== null,
      ),
    ),
  setFindable: ({ findable }) =>
    Effect.flatMap(CurrentUser, ({ id }) =>
      setFindable(createD1Database(), id, findable ? new Date() : null),
    ),
  listProjects: () =>
    Effect.flatMap(asker, (asker) => listProjects(store(), asker)),
  getProject: ({ project }) =>
    Effect.gen(function* () {
      const who = yield* asker;
      return {
        ...(yield* getProject(store(), who, project)),
        invited: yield* listInvited(store(), who, project),
      };
    }),
  makeProject: (made) =>
    Effect.flatMap(asker, (asker) => makeProject(store(), asker, made)),
  renameProject: ({ project, name }) =>
    Effect.flatMap(asker, (asker) =>
      renameProject(store(), asker, project, name),
    ),
  deleteProject: ({ project }) =>
    Effect.flatMap(asker, (asker) => deleteProject(store(), asker, project)),
  changeRole: ({ project, person, role }) =>
    Effect.flatMap(asker, (asker) =>
      changeRole(store(), asker, project, person, role),
    ),
  removePerson: ({ project, person }) =>
    Effect.flatMap(asker, (asker) =>
      removePerson(store(), asker, project, person),
    ),
  leaveProject: ({ project }) =>
    Effect.flatMap(asker, (asker) =>
      removePerson(store(), asker, project, asker.person),
    ),
  invite: ({ project, ...who }, { headers }) =>
    Effect.flatMap(guest(headers), (guest) =>
      invite(store(), guest, project, who),
    ),
  cancelInvitation: ({ invitation }, { headers }) =>
    Effect.flatMap(guest(headers), (guest) =>
      cancelInvitation(store(), guest, invitation),
    ),
  listInvitations: () =>
    Effect.flatMap(asker, (asker) => listInvitations(store(), asker)),
  answerInvitation: ({ invitation, isAccepted }, { headers }) =>
    Effect.flatMap(guest(headers), (guest) =>
      answerInvitation(store(), guest, invitation, isAccepted),
    ),
  getDevice: ({ endpoint }, { headers }) =>
    Effect.map(
      Effect.flatMap(signIn(headers), (owner) =>
        Effect.promise(() =>
          endpoint === null
            ? Promise.resolve(false)
            : isKept(createD1Database(), owner, endpoint),
        ),
      ),
      (isOn) => ({
        senderKey: sender().publicKey,
        state: isOn ? ("on" as const) : ("off" as const),
      }),
    ),
  keepDevice: (device, { headers }) =>
    Effect.gen(function* () {
      const owner = yield* signIn(headers);
      const now = yield* Clock.currentTimeMillis;
      yield* Effect.promise(() =>
        keepDevice(createD1Database(), owner, device, new Date(now)),
      );
    }),
  forgetDevice: ({ endpoint }, { headers }) =>
    Effect.flatMap(signIn(headers), (owner) =>
      Effect.promise(() => forgetDevice(createD1Database(), owner, endpoint)),
    ),
  getEmailNews: () =>
    Effect.gen(function* () {
      const { id } = yield* CurrentUser;
      const { hasAddress, ...chosen } = yield* Effect.promise(() =>
        readEmailNews(createD1Database(), id),
      );
      const obstacle = !mailer()
        ? ("no service" as const)
        : hasAddress
          ? null
          : ("no address" as const);
      return { ...chosen, obstacle };
    }),
  setEmailNews: (choice) =>
    Effect.gen(function* () {
      const { id } = yield* CurrentUser;
      const now = new Date(yield* Clock.currentTimeMillis);
      yield* Effect.promise(() =>
        setEmailNews(createD1Database(), id, choice, now),
      );
    }),
});
