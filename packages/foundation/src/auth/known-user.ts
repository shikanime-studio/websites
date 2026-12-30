import type * as Copies from "@shikanime-studio/sdk/copies";
import type { StudioUser } from "@shikanime-studio/sdk/session";
import type { AsyncResult } from "effect/reactivity/AsyncResult";
import { StudioUserSchema } from "@shikanime-studio/sdk/session";
import { Effect, Option } from "effect";
import {
  isInitial,
  isSuccess,
  map,
  success,
} from "effect/reactivity/AsyncResult";
import * as Atom from "effect/reactivity/Atom";

/** How long to wait for a server before going by who was there last. */
const patience = "4 seconds";

/**
 * Who uses the app on this device. The server says so; until it does, and when
 * it is out of reach, it is who was signed in last.
 *
 * What the app keeps belongs to that person: it is erased as soon as the server
 * says that nobody is signed in, or someone else.
 */
export function knownUser<Session, E>({
  copies,
  ask,
  userOf,
}: {
  copies: Copies.Copies;
  /** The session, or null without one. It fails when the server can't tell. */
  ask: Effect.Effect<Session | null, E>;
  userOf: (session: Session) => StudioUser;
}) {
  const toUser = (session: Session | null) =>
    session === null ? null : userOf(session);
  const last = copies.of(["user"], StudioUserSchema);

  const learn = Effect.fnUntraced(function* (session: Session | null) {
    const user = toUser(session);
    const before = Option.getOrNull(yield* last.read);
    if (before && before.id !== user?.id) yield* copies.forgetAll;
    if (user) yield* last.write(user);
  });

  const asked = Effect.tap(ask, learn);
  // Only the browser knows. The server leaves it open.
  const here = typeof window !== "undefined";
  const sessionAtom = Atom.make(here ? asked : Effect.never);
  const lastAtom = Atom.make(
    here ? Effect.map(last.read, Option.getOrNull) : Effect.never,
  );

  const userAtom = Atom.readable(
    (get): AsyncResult<StudioUser | null, E> => {
      const now = map(get(sessionAtom), toUser);
      if (isSuccess(now)) return now;
      const before = get(lastAtom);
      // Without an answer it is who was here last, once that is read.
      if (!isSuccess(before)) return isInitial(before) ? before : now;
      // Nobody was here: that is only an answer once there is no other.
      return before.value === null
        ? now
        : success(before.value, { waiting: isInitial(now) });
    },
    (refresh) => {
      refresh(sessionAtom);
    },
  );

  return {
    sessionAtom,
    userAtom,
    isSignedIn: () =>
      Effect.runPromise(
        asked.pipe(
          Effect.timeout(patience),
          Effect.map((session) => session !== null),
          Effect.catch(() => Effect.map(last.read, Option.isSome)),
        ),
      ),
    forget: copies.forgetAll,
    /** Who was signed in last on this device. */
    last: Effect.map(last.read, Option.getOrNull),
    whoAsks: Effect.map(asked, (session) => toUser(session)?.id ?? null),
  };
}
