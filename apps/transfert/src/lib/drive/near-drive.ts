import type { Near } from "@shikanime-studio/vfs";
import {
  copiesTier,
  forgetRead,
  makeTiers,
  onlyFor,
  openNear,
  Unavailable,
  Vfs,
} from "@shikanime-studio/vfs";
import { layerDrive } from "@shikanime-studio/vfs/drive";
import { Effect } from "effect";
import { session } from "../auth-client";
import { driveName } from "./drive-storage";

/** Bytes that the copies of one drive take in this browser. */
const Room = 4 * 1024 ** 3;

const whoAsks = Effect.mapError(
  session.whoAsks,
  () => new Unavailable({ message: "Nobody said who is signed in" }),
);

const open = (owner: string, project: string | null) =>
  Effect.gen(function* () {
    const name = driveName(owner, project);
    const far = yield* Effect.provide(
      Vfs,
      layerDrive(project === null ? {} : { project }),
    );
    const tiers = yield* makeTiers([copiesTier(name, Room)]);
    return onlyFor(owner, whoAsks, yield* openNear({ far, name, tiers }));
  });

const opened = new Map<string, Effect.Effect<Near>>();

/**
 * Someone's own drive, or the folder of a project, with what this browser keeps
 * of it. There is one for the whole page.
 */
export const nearDrive = (owner: string, project: string | null) =>
  Effect.suspend(() => {
    const name = driveName(owner, project);
    const before = opened.get(name);
    if (before) return before;
    const drive = Effect.runSync(
      Effect.cached(Effect.uninterruptible(open(owner, project))),
    );
    opened.set(name, drive);
    return drive;
  });

/** Who may not look at a drive any more keeps no copy of it either. */
export const forgetDrive = (owner: string, project: string | null) =>
  Effect.suspend(() => {
    const name = driveName(owner, project);
    opened.delete(name);
    return forgetRead((one) => one === name);
  });
