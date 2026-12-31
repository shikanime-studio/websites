import type { BoxMember, BoxPeople } from "@shikanime-studio/boites-sdk/people";
import { Clock, Effect } from "effect";

/** Someone who was taken out of a box can still open it for this long. */
export const RememberedFor = 30_000;
/** Then all are forgotten: it is only there to ask less. */
const MostRemembered = 1000;

/**
 * Asks an app once for the many files that someone opens at a time. Only what
 * it answered is kept from one request to the next, since a Worker can't wait
 * for what another request asked. Who was not let in is asked for again, as they
 * may be let in at any moment.
 */
export const remembering = (
  people: (typeof BoxPeople)["Service"],
): (typeof BoxPeople)["Service"] => {
  const known = new Map<string, { member: BoxMember; until: number }>();
  return {
    ...people,
    memberOf: Effect.fnUntraced(function* (box, person) {
      const key = `${box} ${person}`;
      const now = yield* Clock.currentTimeMillis;
      const before = known.get(key);
      if (before && before.until > now) return before.member;
      known.delete(key);
      const member = yield* people.memberOf(box, person);
      if (member) {
        if (known.size >= MostRemembered) known.clear();
        known.set(key, { member, until: now + RememberedFor });
      }
      return member;
    }),
  };
};
