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

export interface ActiveSession {
  id: string;
  userAgent?: string | null | undefined;
  ipAddress?: string | null | undefined;
  createdAt: Date;
}

export const sessionsAtom = make(
  Effect.tryPromise({
    try: async (): Promise<ActiveSession[]> => {
      const { data } = await authClient.listSessions();
      return (data ?? []) as ActiveSession[];
    },
    catch: () => [] as ActiveSession[],
  }),
).pipe(setIdleTTL(KEPT), revalidated);

export interface LinkedAccount {
  id: string;
  providerId: string;
}

export const accountsAtom = make(
  Effect.tryPromise({
    try: async (): Promise<LinkedAccount[]> => {
      const { data } = await authClient.listAccounts();
      return (data ?? []) as LinkedAccount[];
    },
    catch: () => [] as LinkedAccount[],
  }),
).pipe(setIdleTTL(KEPT), revalidated);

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
