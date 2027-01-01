import { useNavigate, useRouter } from "@tanstack/react-router";
import { Duration } from "effect";
import { useEffect, useState } from "react";
import { PAGE_POLICY } from "../lib/config";

declare module "@tanstack/react-router" {
  /** Kept with an entry of the history, so still known after a refresh. */
  interface HistoryState {
    /** The email address, or a part of it, that was searched for. */
    peopleSearch?: string;
  }
}

const pause = Duration.toMillis(PAGE_POLICY.historyPause);

/**
 * Whom an admin searches for, still there after a refresh and on the way back.
 * It is an email address, which the address of a page must not hold: servers
 * write those down, and people send them to others.
 */
export function usePeopleSearch() {
  const router = useRouter();
  const navigate = useNavigate();
  const kept: unknown = router.latestLocation.state.peopleSearch;
  const [search, setSearch] = useState(typeof kept === "string" ? kept : "");

  useEffect(() => {
    const keep = setTimeout(() => {
      const { state } = router.latestLocation;
      if ((state.peopleSearch ?? "") === search) return;
      void navigate({
        to: ".",
        replace: true,
        resetScroll: false,
        state: (current) => ({ ...current, peopleSearch: search }),
      });
    }, pause);
    return () => clearTimeout(keep);
  }, [navigate, router, search]);

  return [search, setSearch] as const;
}
