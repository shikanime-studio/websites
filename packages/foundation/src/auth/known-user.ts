import type * as Copies from "@shikanime-studio/sdk/copies";
import type { StudioUser } from "@shikanime-studio/sdk/session";
import type { Duration } from "effect";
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
import { usualUser } from "../usual";

/** Who the server says it is or, without an answer, who was here last. */
function whoItIs<E>(
  now: AsyncResult<StudioUser | null, E>,
  before: AsyncResult<StudioUser | null>,
): AsyncResult<StudioUser | null, E> {
  if (isSuccess(now)) return now;
  if (!isSuccess(before)) return isInitial(before) ? before : now;
  // Nobody was here: that is only an answer once there is no other.
  return before.value === null
    ? now
    : success(before.value, { waiting: isInitial(now) });
}

/** Who was here last, and what to do once the server says who is. */
function lastUser(copies: Copies.Copies) {
  const last = copies.of(["user"], StudioUserSchema);
  return {
    read: Effect.map(last.read, Option.getOrNull),
    learn: Effect.fnUntraced(function* (user: StudioUser | null) {
      const before = Option.getOrNull(yield* last.read);
      if (before && before.id !== user?.id) yield* copies.forgetAll;
      if (user) yield* last.write(user);
    }),
  };
}

/** Only the browser knows. The server leaves it open. */
const inBrowser = <A, E>(effect: Effect.Effect<A, E>) =>
  typeof window === "undefined" ? Effect.never : effect;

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
  patience = usualUser,
}: {
  copies: Copies.Copies;
  /** The session, or null without one. It fails when the server can't tell. */
  ask: Effect.Effect<Session | null, E>;
  userOf: (session: Session) => StudioUser;
  /** How long to wait for a server before going by who was here last. */
  patience?: Duration.Input;
}) {
  const toUser = (session: Session | null) =>
    session === null ? null : userOf(session);
  const last = lastUser(copies);
  const asked = Effect.tap(ask, (session) => last.learn(toUser(session)));
  const sessionAtom = Atom.make(inBrowser(asked));
  const lastAtom = Atom.make(inBrowser(last.read));

  const userAtom = Atom.readable(
    (get) => whoItIs(map(get(sessionAtom), toUser), get(lastAtom)),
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
          Effect.catch(() => Effect.map(last.read, (user) => user !== null)),
        ),
      ),
    forget: copies.forgetAll,
    /** Who was signed in last on this device. */
    last: last.read,
    whoAsks: Effect.map(asked, (session) => toUser(session)?.id ?? null),
  };
}
