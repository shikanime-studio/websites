import type { StorageKind } from "@shikanime-studio/boites-sdk/boxes";
import { PlacesSchema } from "@shikanime-studio/boites-sdk/contract";
import * as Copies from "@shikanime-studio/sdk/copies";
import { Effect, Layer } from "effect";
import * as Atom from "effect/reactivity/Atom";
import { askBoites } from "../../rpc/client";
import { isUnavailable } from "../files/files-atoms";
import { FilesKey } from "../files/files-outbox";
import { ownerOf } from "../files/owner";

const PlacesKey = "places";
const runtime = Atom.runtime(Layer.empty);
/** The room that is left is another one too. */
const Changes = { reactivityKeys: [PlacesKey, FilesKey] };

/** Where who is signed in can keep their files, and does. */
export const placesAtom = runtime
  .atom((get) =>
    Copies.deviceFirst({
      copy: Copies.device.of(["places"], PlacesSchema),
      ask: Effect.andThen(
        ownerOf(get),
        askBoites((server) => server.places()),
      ),
      away: isUnavailable,
    }),
  )
  .pipe(Atom.withReactivity([PlacesKey]));

export const choosePlaceAtom = runtime.fn(
  (storage: StorageKind) =>
    askBoites((server) => server.choosePlace({ storage })),
  Changes,
);

/** What is in their Google Drive stays there. */
export const forgetGoogleAtom = runtime.fn(
  () => askBoites((server) => server.forgetGoogle()),
  Changes,
);
