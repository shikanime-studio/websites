import * as Copies from "@shikanime-studio/sdk/copies";
import { AppsSchema } from "@shikanime-studio/vfs/boites";
import { Effect, Layer } from "effect";
import * as Atom from "effect/reactivity/Atom";
import { askBoites } from "../files/ask-boites";
import { isUnavailable } from "../files/files-atoms";
import { ownerOf } from "../files/owner";

/** The apps that keep files for who is signed in, and the room they take. */
export const appsAtom = Atom.runtime(Layer.empty).atom((get) =>
  Copies.deviceFirst({
    copy: Copies.device.of(["apps"], AppsSchema),
    ask: Effect.andThen(
      ownerOf(get),
      askBoites((api) => api.apps()),
    ),
    away: isUnavailable,
  }),
);
