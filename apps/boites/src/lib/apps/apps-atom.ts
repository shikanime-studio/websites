import { AppsSchema } from "@shikanime-studio/boites-sdk/contract";
import * as Copies from "@shikanime-studio/sdk/copies";
import { Effect, Layer } from "effect";
import * as Atom from "effect/reactivity/Atom";
import { askBoites } from "../../rpc/client";
import { isUnavailable } from "../files/files-atoms";
import { ownerOf } from "../files/owner";

/** The apps that keep files for who is signed in, and the room they take. */
export const appsAtom = Atom.runtime(Layer.empty).atom((get) =>
  Copies.deviceFirst({
    copy: Copies.device.of(["apps"], AppsSchema),
    ask: Effect.andThen(
      ownerOf(get),
      askBoites((server) => server.apps()),
    ),
    away: isUnavailable,
  }),
);
