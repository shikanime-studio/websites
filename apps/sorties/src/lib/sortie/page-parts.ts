import type { Plan, SortieStatus } from "../types";
import type { Moment } from "./moment";

/**
 * Where a part of a sortie stands: on its page, with what nobody needs yet, or
 * not at all.
 */
export type Spot = "more" | "nowhere" | "page";

const placed = (isThere: boolean, isForNow: boolean): Spot =>
  isThere ? (isForNow ? "page" : "more") : "nowhere";

interface Given {
  readonly moment: Moment;
  /** Whether there are files to open. */
  readonly hasFiles: boolean;
}

/** The parts of a shoot, for who is on it. */
export const shootParts = ({
  moment,
  hasFiles,
  status,
  photoCount,
  isOwner,
}: Given & {
  readonly status: SortieStatus;
  readonly photoCount: number;
  readonly isOwner: boolean;
}) => {
  const hasCome = moment !== "before";
  return {
    photos: placed(true, hasCome || photoCount > 0),
    files: placed(true, hasCome || hasFiles),
    // The rest comes by itself, with the date and with the photos.
    nextStep: placed(status === "requested", true),
    positions: placed(moment !== "after", moment === "day"),
    invites: placed(isOwner, false),
  };
};

/** The parts of the page behind a link, for whoever has it. */
export const sharedParts = ({
  moment,
  hasFiles,
  standing,
  isInvited = false,
}: Given & {
  readonly standing: Plan["viewer"];
  /** Whether a role waits for who came by this link. */
  readonly isInvited?: boolean;
}) => {
  const isOnIt = standing !== "visitor";
  const hasCome = moment !== "before";
  const isDay = moment === "day";
  return {
    // Whether they come is all that is asked of a guest.
    answer: placed(moment !== "after" && (isInvited || !isOnIt), true),
    files: placed(isOnIt, hasCome || hasFiles),
    // Whoever has the link can find the others, on the day alone.
    positions: placed((isOnIt && moment === "before") || isDay, isDay),
    notes: placed(standing === "owner", false),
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
    "convention",
    ...(moment === "after" ? [] : files),
    ...(isLinkNext ? [] : (["link"] as const)),
    "notes",
    "invites",
    ...(moment === "day" ? [] : (["positions"] as const)),
  ];
}
