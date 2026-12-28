import type { BoardSearch } from "../lib/sortie/board";
import { useNavigate, useSearch } from "@tanstack/react-router";

/** The search of the first page, which its address keeps. */
export function useBoardSearch() {
  const search = useSearch({ from: "/" });
  const navigate = useNavigate({ from: "/" });
  return {
    search,
    narrow: (patch: BoardSearch) => {
      void navigate({
        search: (current) => ({ ...current, ...patch }),
        replace: true,
        resetScroll: false,
      });
    },
    clear: () => {
      void navigate({ search: {}, replace: true });
    },
  };
}
