import type { BusyInterval } from "./google";

/**
 * Sample availability, used only when a participant has no Google grant.
 *
 * It exists so the planner can be walked through end to end before OAuth
 * credentials are in place — a demo you can click through is worth more than a
 * screenshot of a form. Every row produced this way is flagged `isDemo` and the
 * interface says so next to the person's name; it is never mixed silently into
 * real data.
 */
export function demoBusyFor(seed: string, days: number): BusyInterval[] {
  // Deterministic per person, so two page loads of the same demo agree.
  let state = 0;
  for (let index = 0; index < seed.length; index += 1) {
    state = (state * 31 + seed.charCodeAt(index)) % 100000;
  }
  const next = (): number => {
    state = (state * 1103515245 + 12345) % 2147483648;
    return state / 2147483648;
  };

  const day = 24 * 60 * 60 * 1000;
  const hour = 60 * 60 * 1000;
  const base = new Date();
  base.setUTCHours(0, 0, 0, 0);
  const intervals: BusyInterval[] = [];

  for (let index = 0; index < days; index += 1) {
    const dayStart = base.getTime() + index * day;
    // One or two blocks a day, biased to weekday working hours.
    const blocks = next() < 0.35 ? 2 : 1;
    for (let block = 0; block < blocks; block += 1) {
      const startHour = 9 + Math.floor(next() * 9);
      const lengthHours = 1 + Math.floor(next() * 3);
      intervals.push({
        startsAt: dayStart + startHour * hour,
        endsAt: dayStart + (startHour + lengthHours) * hour,
      });
    }
    if (next() < 0.22) {
      // A whole day away.
      intervals.push({
        startsAt: dayStart,
        endsAt: dayStart + day,
      });
    }
  }
  return intervals;
}
