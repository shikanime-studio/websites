import type { StageState } from "./sharing";
import type { SortieStatus } from "./sortie";
import { SORTIE_STATUSES } from "./sortie";

const stateOf = (index: number, current: number): StageState =>
  index < current ? "done" : index === current ? "current" : "upcoming";

/** Every status of a shoot, and how it stands to the one it has. */
export function stepsTo(status: SortieStatus) {
  // Nothing follows a delivery, so it is done as well.
  const current =
    status === "delivered"
      ? SORTIE_STATUSES.length
      : SORTIE_STATUSES.indexOf(status);
  return SORTIE_STATUSES.map((key, index) => ({
    key,
    state: stateOf(index, current),
  }));
}
