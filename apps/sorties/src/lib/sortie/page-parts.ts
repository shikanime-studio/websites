import type { Plan } from "../types";
import type { Moment } from "./moment";

/** Which parts the page behind a link has, for whoever has it. */
export const sharedParts = ({
  moment,
  standing,
}: {
  readonly moment: Moment;
  readonly standing: Plan["viewer"];
}) => {
  const isOnIt = standing !== "visitor";
  return {
    // Whether they come is all that is asked of a guest.
    answer: moment !== "after" && !isOnIt,
    files: isOnIt,
    // Whoever has the link can find the others, on the day alone.
    positions: moment === "day" || (isOnIt && moment === "before"),
    link: standing === "owner",
    // Who writes the notes reads them where they are written.
    notes: standing === "owner",
    brief: standing !== "owner",
  };
};

export type PartName =
  | "answer"
  | "brief"
  | "files"
  | "link"
  | "notes"
  | "people"
  | "photos"
  | "positions"
  | "subjects"
  | "whenWhere";

/**
 * The parts of a sortie as they are read, below what it is: the one thing to
 * do now, when and where, who, the files, and what is rare. The same order
 * goes for every screen and for who listens to the page.
 */
export function pageOrder({
  moment,
  isUnsent = false,
}: {
  readonly moment: Moment;
  /** Whether nobody came yet by the link of who looks at it. */
  readonly isUnsent?: boolean;
}): readonly PartName[] {
  const files = ["photos", "files"] as const;
  const isLinkNext = isUnsent && moment !== "after";
  return [
    "answer",
    ...(moment === "day" ? (["positions"] as const) : []),
    ...(isLinkNext ? (["link"] as const) : []),
    ...(moment === "after" ? files : []),
    "whenWhere",
    "brief",
    "people",
    "notes",
    "subjects",
    ...(moment === "after" ? [] : files),
    ...(isLinkNext ? [] : (["link"] as const)),
    ...(moment === "day" ? [] : (["positions"] as const)),
  ];
}
