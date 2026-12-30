import { useNavigate, useSearch } from "@tanstack/react-router";
import { readPageSearch } from "../lib/sortie/page-search";

/** The first day of the week to show, if the address says one. */
export function useWeekInAddress() {
  const { week } = readPageSearch(useSearch({ strict: false }));
  const navigate = useNavigate();
  return {
    week: week ?? null,
    showWeek: (next: string) => {
      void navigate({
        to: ".",
        search: (current: Record<string, unknown>) => ({
          ...current,
          week: next,
        }),
        // Leafing is not a step to go back through.
        replace: true,
        resetScroll: false,
        state: (current) => current,
      });
    },
  };
}
