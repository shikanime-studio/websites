import { bareFile, placesOf } from "./scrub";

/** How far to follow what caused what caused an error. */
const MostCauses = 5;

/** The error, then what caused it, and so on. */
export function causesOf(error: unknown): readonly unknown[] {
  const causes: unknown[] = [];
  let next = error;
  while (next !== undefined && next !== null && causes.length < MostCauses) {
    causes.push(next);
    next = next instanceof Error ? next.cause : undefined;
  }
  return causes;
}

/**
 * The first cause is nearest to what broke. What is around it often says only
 * where it was caught.
 */
export const firstPlacesOf = (
  causes: readonly unknown[],
  fileOf = bareFile,
): string =>
  causes
    .map((error) =>
      error instanceof Error ? placesOf(error.stack ?? "", fileOf) : "",
    )
    .filter((places) => places !== "")
    .at(-1) ?? "";
