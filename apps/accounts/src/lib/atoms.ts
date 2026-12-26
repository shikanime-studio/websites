import { Effect } from "effect";
import { make, setIdleTTL, swr } from "effect/reactivity/Atom";
import { Client } from "../rpc/client";
import { authClient } from "./auth-client";


export interface SessionUser {
  name: string;
  email: string;
  emailVerified: boolean;
  image?: string | null | undefined;
}

export interface SessionData {
  user?: SessionUser;
  session?: { id?: string };
}

/** The auth client resolves cookies in the browser; SSR renders the empty state. */
export const sessionAtom = make(
  Effect.tryPromise({
    try: async (): Promise<SessionData | null> => {
      const { data, error } = await authClient.getSession();
      return error ? null : (data ?? null);
    },
    catch: () => null,
  }),
);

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
