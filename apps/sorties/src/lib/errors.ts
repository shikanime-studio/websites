import { Data } from "effect";

/**
 * What can go wrong, as values instead of strings.
 *
 * Every failure the UI has to distinguish gets its own tag, so a caller matches
 * on the case rather than parsing a message. A message that only a human reads
 * stays a string, but it rides inside a tagged error so the shape is uniform.
 */

export class NotSignedIn extends Data.TaggedError("NotSignedIn")<{
  readonly message: string;
}> {}

export class SortieNotFound extends Data.TaggedError("SortieNotFound")<{
  readonly message: string;
}> {}

export class SortieNotCreated extends Data.TaggedError("SortieNotCreated")<{
  readonly message: string;
}> {}

export class CalendarUnavailable extends Data.TaggedError(
  "CalendarUnavailable",
)<{
  readonly reason: "not_connected" | "expired" | "quota" | "unknown";
  readonly message: string;
}> {}

export class EventCreationFailed extends Data.TaggedError(
  "EventCreationFailed",
)<{
  readonly message: string;
  readonly slotSaved: boolean;
}> {}

export type SortieError =
  | NotSignedIn
  | SortieNotFound
  | SortieNotCreated
  | CalendarUnavailable
  | EventCreationFailed;

export const notSignedIn = (): NotSignedIn =>
  new NotSignedIn({ message: "Sign in first." });
