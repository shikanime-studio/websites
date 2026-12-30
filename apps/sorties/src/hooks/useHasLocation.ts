import { useSyncExternalStore } from "react";

const never = () => () => undefined;

/** Whether this browser can tell where it is. A server supposes that it can. */
export const useHasLocation = (): boolean =>
  useSyncExternalStore(
    never,
    () => "geolocation" in navigator,
    () => true,
  );
