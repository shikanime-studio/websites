import { Schema } from "effect";

/** The token is missing or old, or does not allow this. */
export class NotAuthorized extends Schema.TaggedError<NotAuthorized>()(
  "NotAuthorized",
  {},
  { httpApiStatus: 401 },
) {}
