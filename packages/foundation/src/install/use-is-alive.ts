import { useSyncExternalStore } from "react";

const never = () => () => {};

/** Whether the page runs in a browser yet. What the server wrote does not. */
export const useIsAlive = (): boolean =>
  useSyncExternalStore(
    never,
    () => true,
    () => false,
  );
