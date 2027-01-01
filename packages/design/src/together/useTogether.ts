import type { Waits } from "../usual";
import type { Filled } from "./filling";
import type { Lack } from "./together";
import {
  use,
  useLayoutEffect,
  useRef,
  useState,
  useSyncExternalStore,
} from "react";
import { FilledContext } from "./filling";
import { next, showsAt, Together } from "./together";

const never = () => () => {};

/** Whether the page is the one that the server made, and not alive yet. */
const useIsServed = () =>
  useSyncExternalStore(
    never,
    () => false,
    () => true,
  );

/** Counts what is waited for, and tells who listens when that changes. */
function counting() {
  const waiting = { answer: 0, filling: 0 };
  let changed = () => {};
  const listen = (told: () => void) => {
    changed = told;
    return () => {
      changed = () => {};
    };
  };
  const count = (lack: keyof typeof waiting, by: 1 | -1) => {
    waiting[lack] += by;
    // One thing often takes the place of another: both are told of first.
    queueMicrotask(() => changed());
  };
  const filled: Filled = {
    wait: (lack) => {
      count(lack, 1);
      return () => count(lack, -1);
    },
  };
  const lackOf = (isRead: boolean): Lack => {
    if (!isRead || waiting.answer > 0) return "answer";
    return waiting.filling > 0 ? "filling" : "nothing";
  };
  return { filled, lackOf, listen };
}

/** Has the part around wait for this one, until it shows. */
function useTellsAround() {
  const around = use(FilledContext);
  const doneRef = useRef<(() => void) | null>(null);
  const [tell] = useState(() => (isShown: boolean) => {
    if (isShown) {
      doneRef.current?.();
      doneRef.current = null;
    } else {
      doneRef.current ??= around?.wait("filling") ?? null;
    }
  });
  useLayoutEffect(() => () => tell(true), [tell]);
  return tell;
}

/** Follows what a part of a page is made of, and says when it shows. */
export function useTogether(isRead: boolean, waits: Waits) {
  const isServed = useIsServed();
  const [wasServed] = useState(isServed);
  // What people see already, as the server made it, is never taken away.
  const [state, setState] = useState<Together>(() =>
    isServed && isRead
      ? Together.Shown()
      : Together.Reading({ since: performance.now() }),
  );
  const tellAround = useTellsAround();
  const [{ filled, lackOf, listen }] = useState(counting);

  // Before anything is painted, and after what is inside has said what it
  // lacks.
  useLayoutEffect(() => {
    let timer: ReturnType<typeof setTimeout> | undefined;
    const look = () => {
      clearTimeout(timer);
      const seen = { lack: lackOf(isRead), now: performance.now() };
      const after = next(state, seen, waits);
      setState(after);
      tellAround(after._tag === "Shown");
      if (after._tag !== "Filling") return;
      timer = setTimeout(look, showsAt(after, seen, waits) - seen.now);
    };
    const stop = listen(look);
    look();
    return () => {
      clearTimeout(timer);
      stop();
    };
  }, [isRead, lackOf, listen, state, tellAround, waits]);

  return { filled, isShown: state._tag === "Shown", wasServed };
}
