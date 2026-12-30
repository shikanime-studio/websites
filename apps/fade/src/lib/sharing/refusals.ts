import { Schema } from "effect";

/** It was taken back, answered or left too long, or is for someone else. */
export class InvitationNotFound extends Schema.TaggedError<InvitationNotFound>()(
  "InvitationNotFound",
  {},
) {}

/** They are in the project already. */
export class AlreadyInProject extends Schema.TaggedError<AlreadyInProject>()(
  "AlreadyInProject",
  {},
) {}
