import type { SiteName } from "@shikanime-studio/sdk/site";
import {
  AccountsRpcs,
  NotAllowed,
} from "@shikanime-studio/accounts-sdk/contract";
import { readEach } from "@shikanime-studio/foundation/read-each";
import { CurrentUser } from "@shikanime-studio/sdk/session";
import { and, eq, isNull } from "drizzle-orm";
import { Clock, Effect, Schema } from "effect";
import { createAuth } from "../lib/auth";
import { SITE, TRANSFERT_SITE } from "../lib/config";
import { addCredit, ownCredit } from "../lib/credit/own-credit";
import { createD1Database } from "../lib/db";
import { decided } from "../lib/decided";
import { readEmailNews } from "../lib/email/choice";
import { mailer } from "../lib/email/mailer";
import { chooseEmailNews } from "../lib/email/news-email";
import { unsubscribing } from "../lib/email/unsubscribing";
import { readFindableSince, setFindable } from "../lib/people/people";
import { creditPolicy, emailPolicy, tokenPolicy } from "../lib/policy";
import { forgetDevice, isKept, keepDevice } from "../lib/push/devices";
import { sender } from "../lib/push/sender";
import { may, roleOf } from "../lib/roles";
import { usageOf } from "../lib/usage/usage";
import {
  oauthAccessTokens,
  oauthClients,
  oauthConsents,
  oauthRefreshTokens,
  users,
} from "../schema";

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

export const handlersLayer = AccountsRpcs.toLayer({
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
  getUsage: () =>
    Effect.gen(function* () {
      const { id } = yield* CurrentUser;
      return yield* usageOf(id, {
        ...(yield* decided(tokenPolicy)),
        sites: { transfert: TRANSFERT_SITE },
        sign: async (payload) => {
          const signed = await createAuth().api.signJWT({ body: { payload } });
          return signed.token;
        },
      });
    }),
  getCredit: () =>
    Effect.gen(function* () {
      const { id } = yield* CurrentUser;
      const policy = yield* decided(creditPolicy);
      return yield* ownCredit(createD1Database(), id, policy);
    }),
  addCredit: ({ euros }) =>
    Effect.gen(function* () {
      const { id } = yield* CurrentUser;
      const { stripePatience } = yield* decided(creditPolicy);
      return yield* addCredit(createD1Database(), id, {
        euros,
        stripePatience,
      });
    }),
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
    Effect.flatMap(CurrentUser, ({ id }) =>
      Effect.promise(() => readEmailNews(createD1Database(), id)),
    ),
  setEmailNews: (choice) =>
    Effect.gen(function* () {
      const { id } = yield* CurrentUser;
      yield* chooseEmailNews(createD1Database(), id, choice, {
        ...(yield* decided(emailPolicy)),
        site: SITE,
        unsubscribing: unsubscribing(),
      });
    }).pipe(Effect.provide(mailer())),
});
