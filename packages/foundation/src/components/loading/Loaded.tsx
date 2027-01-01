import type { Cause } from "effect";
import type { Atom } from "effect/reactivity/Atom";
import type { ReactNode } from "react";
import { useAtomRefresh, useAtomValue } from "@effect/atom-react";
import { StudioTogether } from "@shikanime-studio/design";
import { Option } from "effect";
import * as AsyncResult from "effect/reactivity/AsyncResult";

/** Why something was not read, and what there is to do about it. */
export interface Unread<E> {
  cause: Cause.Cause<E>;
  again: () => void;
  isTrying: boolean;
}

interface LoadedProps<A, E> {
  atom: Atom<AsyncResult.AsyncResult<A, E>>;
  /** What stands there until it is read: a ring, or its outline. */
  waiting?: ReactNode;
  /** What stands there when it can't be read. Mostly a `NotLoaded`. */
  failed: (unread: Unread<E>) => ReactNode;
  /** Keeps what was read before on the page, when reading it again fails. */
  keepsOlder?: boolean;
  children: (value: A) => ReactNode;
}

/**
 * What an atom reads, once all of it can show: its outline first, then it with
 * its pictures, or why it is not there. The server of a page doesn't wait for
 * it, as it has no cookies to read it with.
 */
export function Loaded<A, E>({
  atom,
  waiting,
  failed,
  keepsOlder = false,
  children,
}: LoadedProps<A, E>) {
  const result = useAtomValue(atom);
  const again = useAtomRefresh(atom);
  const shown = AsyncResult.match(result, {
    onInitial: () => null,
    onFailure: (failure) => {
      const older = keepsOlder ? AsyncResult.value(failure) : Option.none<A>();
      return Option.match(older, {
        onNone: () =>
          failed({ cause: failure.cause, again, isTrying: failure.waiting }),
        onSome: children,
      });
    },
    onSuccess: ({ value }) => children(value),
  });
  return (
    <StudioTogether isRead={!AsyncResult.isInitial(result)} waiting={waiting}>
      {shown}
    </StudioTogether>
  );
}
