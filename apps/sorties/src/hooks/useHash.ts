import { useSyncExternalStore } from "react";

const never = () => () => {};

/** The part of the page that its address points to, once in the browser. */
export const useHash = (): string =>
  useSyncExternalStore(
    never,
    () => window.location.hash,
    () => "",
  );
