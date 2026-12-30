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
import { layerBoites } from "@shikanime-studio/vfs/boites";
import { Context, Effect, Layer, Scope } from "effect";
import { session } from "../auth-client";
import { self } from "./ask-boites";

/** Bytes that the copies take in this browser. */
const Room = 4 * 1024 ** 3;

const whoAsks = Effect.mapError(
  session.whoAsks,
  () => new Unavailable({ message: "Nobody said who is signed in" }),
);

const open = (owner: string) =>
  Effect.gen(function* () {
    // The client goes with its scope, and is needed as long as the page is.
    const scope = yield* Scope.make();
    const context = yield* Layer.buildWithScope(layerBoites(self), scope);
    const far = Context.get(context, Vfs);
    const tiers = yield* makeTiers([copiesTier(owner, Room)]);
    const near = yield* openNear({ far, name: owner, tiers });
    return onlyFor(owner, whoAsks, near);
  });

const opened = new Map<string, Effect.Effect<Near>>();

/**
 * Someone's files, with what this browser keeps of them. There is one for the
 * whole page.
 */
export const nearFiles = (owner: string) =>
  Effect.suspend(() => {
    const before = opened.get(owner);
    if (before) return before;
    const files = Effect.runSync(
      Effect.cached(Effect.uninterruptible(open(owner))),
    );
    opened.set(owner, files);
    return files;
  });

/** Who has no room any more keeps no copy here either. */
export const forgetFiles = (owner: string) =>
  Effect.suspend(() => {
    opened.delete(owner);
    return forgetRead((name) => name === owner);
  });
