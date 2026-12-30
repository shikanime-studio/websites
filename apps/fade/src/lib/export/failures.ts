import type { MessageKey } from "../../i18n/messages";
import { Cause, Predicate } from "effect";

/** What went wrong, by what to tell someone. */
export const Failures = [
  ["OutOfGpuMemory", "export.OutOfGpuMemory"],
  ["TooManyPixels", "export.TooManyPixels"],
  ["ExportFailed", "export.ExportFailed"],
  ["ModelUnavailable", "people.noModel"],
  ["FindFailed", "people.failed"],
  ["PictureMissing", "backdrop.missing"],
  ["Full", "sync.Full"],
  ["Unavailable", "drive.noAnswer"],
] as const;

/** What to say of an export that failed. */
export function failureOf(cause: Cause.Cause<unknown>): MessageKey {
  const error = Cause.squash(cause);
  const known = Failures.find(([tag]) => Predicate.isTagged(error, tag));
  return known?.[1] ?? "export.failed";
}
