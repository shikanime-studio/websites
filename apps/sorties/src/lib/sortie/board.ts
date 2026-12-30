import type { SortieStatus } from "./sortie";
import { readSlug } from "../convention/convention";
import { isSortieStatus, SORTIE_STATUSES } from "./sortie";

/** As many as can be looked over without a search. */
const FEW = 6;

/** What the address of the first page can say. */
export interface BoardSearch {
  /** The convention to plan a sortie to, by its name in Reiya. */
  readonly convention?: string | undefined;
  readonly q?: string | undefined;
  readonly status?: SortieStatus | undefined;
}

interface Listed {
  readonly title: string;
  readonly characterNames: string | null;
  readonly locationName: string | null;
  readonly status: SortieStatus;
}

export const readBoardSearch = (search: {
  convention?: unknown;
  q?: unknown;
  status?: unknown;
}): BoardSearch => ({
  ...(readSlug(search.convention) === null
    ? {}
    : { convention: String(search.convention) }),
  // An address keeps what was typed, so a number comes back as one.
  ...(typeof search.q === "string" || typeof search.q === "number"
    ? { q: String(search.q) }
    : {}),
  ...(isSortieStatus(search.status) ? { status: search.status } : {}),
});

/** Those with the words in their title, character or place, and the status. */
export function findSorties<T extends Listed>(
  sorties: readonly T[],
  { q = "", status }: Pick<BoardSearch, "q" | "status">,
): T[] {
  const words = q.trim().toLowerCase();
  return sorties.filter(
    (sortie) =>
      (status === undefined || sortie.status === status) &&
      [sortie.title, sortie.characterNames, sortie.locationName].some((text) =>
        (text ?? "").toLowerCase().includes(words),
      ),
  );
}

/** How many there are of each status, in the order they come. */
export const countByStatus = (sorties: readonly Listed[]) =>
  SORTIE_STATUSES.map((status) => ({
    status,
    count: findSorties(sorties, { status }).length,
  }));

/** A search in the address can always be seen and cleared. */
export const needsSearch = (
  sorties: readonly Listed[],
  { q, status }: BoardSearch,
): boolean => sorties.length > FEW || Boolean(q) || status !== undefined;
