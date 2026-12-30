const Day = 24 * 60 * 60 * 1000;
/** How long something deleted can still be had back. */
export const DaysInBin = 30;

/** Whole days until something is erased, counting the one that has begun. */
export const daysLeft = (deletedAt: number, now: number): number =>
  Math.min(
    DaysInBin,
    Math.max(0, Math.ceil(DaysInBin - (now - deletedAt) / Day)),
  );
