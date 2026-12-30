import { useSyncExternalStore } from "react";

const follow = (onChange: () => void) => {
  document.addEventListener("visibilitychange", onChange);
  return () => {
    document.removeEventListener("visibilitychange", onChange);
  };
};

/** Whether this page is what the browser shows, and not another tab or app. */
export const usePageVisible = (): boolean =>
  useSyncExternalStore(
    follow,
    () => document.visibilityState === "visible",
    () => true,
  );
