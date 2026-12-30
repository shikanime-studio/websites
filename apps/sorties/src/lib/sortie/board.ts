import type { SortieStatus } from "./sortie";
import {
  readSubject,
  subjectText,
} from "@shikanime-studio/app/access/subjects";
import { isSortieStatus, SORTIE_STATUSES } from "./sortie";

/** As many as can be looked over without a search. */
const FEW = 6;

/** What the address of the first page can say. */
export interface BoardSearch {
  /** What to plan a sortie about, in another app: "reiya:japan-expo". */
  readonly about?: string | undefined;
  readonly q?: string | undefined;
  readonly status?: SortieStatus | undefined;
}

interface Listed {
  readonly title: string;
  readonly characterName: string | null;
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

/** Those with the words in their title, character or place, and the status. */
export function findSorties<T extends Listed>(
  sorties: readonly T[],
  { q = "", status }: Pick<BoardSearch, "q" | "status">,
): T[] {
  const words = q.trim().toLowerCase();
  return sorties.filter(
    (sortie) =>
      (status === undefined || sortie.status === status) &&
      [sortie.title, sortie.characterName, sortie.locationName].some((text) =>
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
