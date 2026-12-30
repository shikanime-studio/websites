import type { Plan, SortieKind, SortieStatus } from "../types";
import { canPlan } from "../planner/planner";

/**
 * Where a part of a sortie stands: on its page, with what nobody needs yet, or
 * not at all.
 */
export type Spot = "more" | "nowhere" | "page";

const placed = (isThere: boolean, isForNow: boolean): Spot =>
  isThere ? (isForNow ? "page" : "more") : "nowhere";

interface Moment {
  readonly plan: Pick<Plan, "viewer" | "windowStartsOn"> | null;
  readonly startsLocal: string | null;
  /** Whether it is the day of the sortie, or past it. */
  readonly hasCome: boolean;
  /** Whether there are files to open. */
  readonly hasFiles: boolean;
}

/** The planner is for now while a date is looked for, or there is none. */
const plannerSpot = ({ plan, startsLocal }: Moment) =>
  placed(
    plan !== null && canPlan(plan),
    startsLocal === null || (plan?.windowStartsOn ?? null) !== null,
  );

/** The parts of a shoot, for who is on it. */
export const shootParts = (
  shoot: Moment & {
    readonly status: SortieStatus;
    readonly photoCount: number;
    readonly isOwner: boolean;
  },
) => ({
  planner: plannerSpot(shoot),
  photos: placed(true, shoot.hasCome || shoot.photoCount > 0),
  files: placed(true, shoot.hasCome || shoot.hasFiles),
  // A request waits for an answer. The other steps come with the day.
  nextStep: placed(true, shoot.hasCome || shoot.status === "requested"),
  invites: placed(shoot.isOwner, false),
});

/** The parts of the page behind a link, for whoever has it. */
export const sharedParts = (
  sortie: Moment & {
    readonly kind: SortieKind;
    readonly standing: Plan["viewer"];
  },
) => {
  const isOnIt = sortie.standing !== "visitor";
  return {
    notes: placed(sortie.standing === "owner", false),
    planner: plannerSpot(sortie),
    files: placed(isOnIt, sortie.hasCome || sortie.hasFiles),
    // Those of a shoot are on its own page.
    nextStep: placed(
      sortie.standing === "owner" && sortie.kind === "outing",
      sortie.hasCome,
    ),
    positions: placed(isOnIt || sortie.hasCome, sortie.hasCome),
  };
};
