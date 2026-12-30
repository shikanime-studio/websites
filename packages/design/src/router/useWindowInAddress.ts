import { useNavigate, useRouter, useSearch } from "@tanstack/react-router";

declare module "@tanstack/react-router" {
  /** Kept with an entry of the history, so still known after a refresh. */
  interface HistoryState {
    /** The page without the window is the entry before this one. */
    isWindowOpenedHere?: boolean;
  }
}

/**
 * What a window over the page shows, kept in the address under `name`: it is
 * still open after a refresh, and going back closes it before it leaves the
 * page. That is what the back button and the swipe of a phone are for.
 *
 * The route has to let `name` through its `validateSearch`. What `also` holds
 * goes in the address with it, and what else changed there while the window was
 * open stays when it closes.
 */
export function useWindowInAddress(name: string) {
  const router = useRouter();
  const navigate = useNavigate();
  const search: Record<string, unknown> = useSearch({ strict: false });
  const value = search[name];
  const shown = typeof value === "string" ? value : null;

  /** Back to the entry before the window, with `search` as it is by now. */
  const goBackWith = (search: Record<string, unknown>) => {
    const stop = router.history.subscribe(() => {
      stop();
      if (
        router.history.location.search ===
        router.options.stringifySearch(search)
      )
        return;
      void navigate({ to: ".", search, replace: true, resetScroll: false });
    });
    router.history.back();
  };

  const show = (next: string | null, also: Record<string, unknown> = {}) => {
    const isWindowOpenedHere =
      shown !== null && router.latestLocation.state.isWindowOpenedHere === true;
    if (next === null && isWindowOpenedHere) {
      goBackWith({ ...search, ...also, [name]: undefined });
      return;
    }
    if (next === shown && Object.keys(also).length === 0) return;
    void navigate({
      to: ".",
      search: (current: Record<string, unknown>) => ({
        ...current,
        ...also,
        [name]: next ?? undefined,
      }),
      // From one thing to the next in the same window is one step back.
      replace: shown !== null || next === null,
      resetScroll: false,
      state: {
        isWindowOpenedHere:
          next !== null && (shown === null || isWindowOpenedHere),
      },
    });
  };

  return [shown, show] as const;
}
