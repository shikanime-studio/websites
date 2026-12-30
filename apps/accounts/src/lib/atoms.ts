import { Effect, Schema } from "effect";
import { family, make, setIdleTTL, swr } from "effect/reactivity/Atom";
import { Client } from "../rpc/client";
import { authClient } from "./auth-client";

/**
 * Kept for a while after its page is left, so that coming back shows it at
 * once. It is then read again behind what is on the screen.
 */
const KEPT = "5 minutes";
const revalidated = swr({ staleTime: "5 seconds" });

export const authorizedClientsAtom = revalidated(
  Client.query("listAuthorizedClients", undefined, { timeToLive: KEPT }),
);

const ActiveSession = Schema.Struct({
  id: Schema.String,
  userAgent: Schema.optional(Schema.NullOr(Schema.String)),
  ipAddress: Schema.optional(Schema.NullOr(Schema.String)),
  // Better Auth turns the dates of an answer into `Date` by itself.
  createdAt: Schema.Union([Schema.Date, Schema.DateFromString]),
});
export type ActiveSessionType = typeof ActiveSession.Type;

export const Findable = ["findable"];

export const findableAtom = revalidated(
  Client.query("findable", undefined, {
    timeToLive: KEPT,
    reactivityKeys: Findable,
  }),
);

/** What changes with everything that is done to a project. */
export const Projects = ["projects"];

export const projectsAtom = revalidated(
  Client.query("listProjects", undefined, {
    timeToLive: KEPT,
    reactivityKeys: Projects,
  }),
);
export const invitationsAtom = revalidated(
  Client.query("listInvitations", undefined, {
    timeToLive: KEPT,
    reactivityKeys: Projects,
  }),
);
export const projectAtom = family((project: string) =>
  revalidated(
    Client.query(
      "getProject",
      { project },
      { timeToLive: KEPT, reactivityKeys: Projects },
    ),
  ),
);

const LinkedAccount = Schema.Struct({
  id: Schema.String,
  providerId: Schema.String,
});
export type LinkedAccountType = typeof LinkedAccount.Type;

/** What Better Auth answers, checked. A failure has nothing to show. */
const answerAtom = <S extends Schema.ConstraintDecoder<unknown>>(
  item: S,
  ask: () => Promise<{ data: unknown }>,
) =>
  make(
    Effect.tryPromise(ask).pipe(
      Effect.flatMap(({ data }) =>
        Schema.decodeUnknownEffect(Schema.Array(item))(data ?? []),
      ),
      Effect.mapError((): readonly S["Type"][] => []),
    ),
  ).pipe(setIdleTTL(KEPT), revalidated);

export const sessionsAtom = answerAtom(ActiveSession, () =>
  authClient.listSessions(),
);

export const accountsAtom = answerAtom(LinkedAccount, () =>
  authClient.listAccounts(),
);

export const appsAtom = revalidated(
  Client.query("listApps", undefined, { timeToLive: KEPT }),
);

const People = Schema.Struct({
  users: Schema.Array(
    Schema.Struct({
      id: Schema.String,
      name: Schema.String,
      email: Schema.String,
      role: Schema.optionalKey(Schema.NullOr(Schema.String)),
    }),
  ),
  total: Schema.Number,
});

/** How many people are shown at once. The search finds the others. */
export const PEOPLE_SHOWN = 50;

/** D1 refuses a longer LIKE than 50 bytes, of which two are the wildcards. */
const LONGEST_SEARCH = 48;

/** The people whose email address has this in it, the newest first. */
export const peopleAtom = family((search: string) =>
  make(
    Effect.gen(function* () {
      // Left at the next letter, so that a word typed is asked for once.
      if (search) yield* Effect.sleep("250 millis");
      const { data } = yield* Effect.tryPromise(() =>
        authClient.admin.listUsers({
          query: {
            limit: PEOPLE_SHOWN,
            sortBy: "createdAt",
            sortDirection: "desc",
            ...(search
              ? {
                  // The start of a longer one finds the same person.
                  searchValue: search.slice(0, LONGEST_SEARCH),
                  searchField: "email",
                }
              : {}),
          },
        }),
      );
      return yield* Schema.decodeUnknownEffect(People)(data);
    }),
  ),
);

export const EmailNewsKeys = ["emailNews"];

export const emailNewsAtom = revalidated(
  Client.query("getEmailNews", undefined, {
    timeToLive: KEPT,
    reactivityKeys: EmailNewsKeys,
  }),
);
