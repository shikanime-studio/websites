import type { Plan, SortieStatus } from "../types";
import type { Moment } from "./moment";

/** Which parts a shoot has, for who is on it. */
export const shootParts = ({
  moment,
  status,
  photoCount,
  isOwner,
}: {
  readonly moment: Moment;
  readonly status: SortieStatus;
  readonly photoCount: number;
  readonly isOwner: boolean;
}) => ({
  photos: photoCount > 0,
  // The rest comes by itself, with the date and with the files.
  nextStep: status === "requested",
  positions: moment !== "after",
  invites: isOwner,
});

/** Which parts the page behind a link has, for whoever has it. */
export const sharedParts = ({
  moment,
  standing,
  isInvited = false,
}: {
  readonly moment: Moment;
  readonly standing: Plan["viewer"];
  /** Whether a role waits for who came by this link. */
  readonly isInvited?: boolean;
}) => {
  const isOnIt = standing !== "visitor";
  return {
    // Whether they come is all that is asked of a guest.
    answer: moment !== "after" && (isInvited || !isOnIt),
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
  | "convention"
  | "files"
  | "invites"
  | "link"
  | "nextStep"
  | "notes"
  | "people"
  | "photos"
  | "positions"
  | "whenWhere";

/**
 * The parts of a sortie as they are read, below what it is: the one thing to
 * do now, when and where, who, the files, and what is rare. The same order
 * goes for every screen and for who listens to the page.
 */
export function pageOrder({
  moment,
  isAsked = false,
  isUnsent = false,
}: {
  readonly moment: Moment;
  /** Whether it waits for the answer of a photographer. */
  readonly isAsked?: boolean;
  /** Whether nobody came yet by the link of who looks at it. */
  readonly isUnsent?: boolean;
}): readonly PartName[] {
  const files = ["photos", "files"] as const;
  const isLinkNext = isUnsent && moment !== "after";
  return [
    ...(isAsked ? (["nextStep"] as const) : []),
    "answer",
    ...(moment === "day" ? (["positions"] as const) : []),
    ...(isLinkNext ? (["link"] as const) : []),
    ...(moment === "after" ? files : []),
    "whenWhere",
    "brief",
    "people",
    "notes",
    "convention",
    ...(moment === "after" ? [] : files),
    ...(isLinkNext ? [] : (["link"] as const)),
    "invites",
    ...(moment === "day" ? [] : (["positions"] as const)),
  ];
}
