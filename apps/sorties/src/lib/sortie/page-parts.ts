import type { Plan, SortieKind, SortieStatus } from "../types";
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
    // A request waits for an answer. The other steps come with the day.
    nextStep: placed(true, hasCome || status === "requested"),
    positions: placed(moment !== "after", moment === "day"),
    invites: placed(isOwner, false),
  };
};

/** The parts of the page behind a link, for whoever has it. */
export const sharedParts = ({
  moment,
  hasFiles,
  kind,
  standing,
}: Given & {
  readonly kind: SortieKind;
  readonly standing: Plan["viewer"];
}) => {
  const isOnIt = standing !== "visitor";
  const hasCome = moment !== "before";
  const isDay = moment === "day";
  return {
    files: placed(isOnIt, hasCome || hasFiles),
    // Those of a shoot are on its own page.
    nextStep: placed(standing === "owner" && kind === "outing", hasCome),
    // Whoever has the link can find the others, on the day alone.
    positions: placed((isOnIt && moment === "before") || isDay, isDay),
    notes: placed(standing === "owner", false),
  };
};

export type PartName =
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
    ...(moment === "day" ? (["positions"] as const) : []),
    ...(isLinkNext ? (["link"] as const) : []),
    ...(moment === "after" ? files : []),
    "whenWhere",
    "brief",
    "people",
    "convention",
    ...(moment === "after" ? [] : files),
    ...(isLinkNext ? [] : (["link"] as const)),
    ...(isAsked ? [] : (["nextStep"] as const)),
    "notes",
    "invites",
    ...(moment === "day" ? [] : (["positions"] as const)),
  ];
}
