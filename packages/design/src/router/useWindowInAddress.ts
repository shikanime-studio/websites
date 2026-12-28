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
 * The route has to let `name` through its `validateSearch`.
 */
export function useWindowInAddress(name: string) {
  const router = useRouter();
  const navigate = useNavigate();
  const search: Record<string, unknown> = useSearch({ strict: false });
  const value = search[name];
  const shown = typeof value === "string" ? value : null;

  const show = (next: string | null) => {
    const isWindowOpenedHere =
      router.latestLocation.state.isWindowOpenedHere === true;
    if (next === null && isWindowOpenedHere) {
      router.history.back();
      return;
    }
    if (next === shown) return;
    void navigate({
      to: ".",
      search: (current: Record<string, unknown>) => ({
        ...current,
        [name]: next ?? undefined,
      }),
      // From one thing to the next in the same window is one step back.
      replace: shown !== null,
      resetScroll: false,
      state: {
        isWindowOpenedHere: shown === null || isWindowOpenedHere,
      },
    });
  };

  return [shown, show] as const;
}
