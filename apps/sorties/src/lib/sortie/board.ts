import type { PagePolicy } from "../policy";
import type { SortieStatus } from "./sortie";
import { readSubject, subjectText } from "@shikanime-studio/sdk/subjects";
import { isSortieStatus, SORTIE_STATUSES } from "./sortie";

/** What the address of the first page can say. */
export interface BoardSearch {
  /** What to plan a sortie about, in another app: "reiya:japan-expo". */
  readonly about?: string | undefined;
  readonly q?: string | undefined;
  readonly status?: SortieStatus | undefined;
}

interface Listed {
  readonly title: string;
  readonly locationName: string | null;
  readonly status: SortieStatus;
}

const aboutOf = (value: unknown): Pick<BoardSearch, "about"> => {
  const subject = readSubject(value);
  return subject === null ? {} : { about: subjectText(subject) };
};

export const readBoardSearch = (search: {
  about?: unknown;
  q?: unknown;
  status?: unknown;
}): BoardSearch => ({
  ...aboutOf(search.about),
  // An address keeps what was typed, so a number comes back as one.
  ...(typeof search.q === "string" || typeof search.q === "number"
    ? { q: String(search.q) }
    : {}),
  ...(isSortieStatus(search.status) ? { status: search.status } : {}),
});

/** Those with the words in their title or place, and the status. */
export function findSorties<T extends Listed>(
  sorties: readonly T[],
  { q = "", status }: Pick<BoardSearch, "q" | "status">,
): T[] {
  const words = q.trim().toLowerCase();
  return sorties.filter(
    (sortie) =>
      (status === undefined || sortie.status === status) &&
      [sortie.title, sortie.locationName].some((text) =>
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
  { fewSorties }: Pick<PagePolicy, "fewSorties">,
): boolean => sorties.length > fewSorties || Boolean(q) || status !== undefined;
