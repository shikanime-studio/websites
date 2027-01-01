import type { ReadError } from "@shikanime-studio/vfs";
import { askApp } from "@shikanime-studio/sdk/ask";
import { Denied, Unavailable } from "@shikanime-studio/vfs";
import { Effect } from "effect";
import { usualBoites } from "../usual";
import { BoitesAccessRpcs, boitesPath } from "./contract";
import { makeRenewed } from "./renewed";

/** What lets this page reach someone's own files in Boites. */
const access = makeRenewed(
  askApp(BoitesAccessRpcs, { url: boitesPath, within: usualBoites }, (app) =>
    app.access(),
  ),
);

export const boitesAccess = access.current;

/** Whether it was there the last time, for what can't wait for an answer. */
export const hasBoitesAccess = access.isKept;

export const forgetBoitesAccess = access.forget;

const refused = {
  NotAllowed: () => Effect.succeed(null),
  NotSignedIn: () => Effect.succeed(null),
};

/** Null for who gave none. The client takes a defect for a lack of network. */
export const boitesToken: Effect.Effect<string | null> = boitesAccess.pipe(
  Effect.map(({ token }) => token),
  Effect.catchTags(refused),
  Effect.orDie,
);

/** Whose files they are now. */
export const boitesPerson: Effect.Effect<string, ReadError> = boitesAccess.pipe(
  Effect.map(({ person }) => person),
  Effect.catchTags(refused),
  Effect.mapError(({ message }) => new Unavailable({ message })),
  Effect.flatMap((person) =>
    person === null ? Effect.fail(new Denied()) : Effect.succeed(person),
  ),
);
