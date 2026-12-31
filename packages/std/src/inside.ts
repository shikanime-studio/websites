import { Predicate } from "effect";

/** What libraries put the error that they met under. */
const inner = ["cause", "reason", "defect"] as const;

/** An error can hold itself, and nobody wraps one this often. */
const deepest = 8;

/** Looks at what was thrown, and at all that it was thrown because of. */
export function findInside<A>(
  thrown: unknown,
  look: (error: unknown) => A | null,
  depth = 0,
): A | null {
  const found = look(thrown);
  if (found !== null) return found;
  if (!Predicate.isObject(thrown) || depth === deepest) return null;
  for (const key of inner) {
    const deeper = Predicate.hasProperty(thrown, key)
      ? findInside(thrown[key], look, depth + 1)
      : null;
    if (deeper !== null) return deeper;
  }
  return null;
}
