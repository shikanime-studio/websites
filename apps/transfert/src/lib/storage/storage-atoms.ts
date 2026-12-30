import * as Copies from "@shikanime-studio/sdk/copies";
import { Layer } from "effect";
import * as Atom from "effect/reactivity/Atom";
import { askStorage, forgetGoogle, StorageSchema } from "./storage-api";

const isUnavailable = ({ _tag }: { readonly _tag: string }) =>
  _tag === "Unavailable";

/** Where who is signed in keeps their files. */
export const storageAtom = Atom.make(
  Copies.deviceFirst({
    copy: Copies.device.of(["storage"], StorageSchema),
    ask: askStorage(),
    away: isUnavailable,
  }),
).pipe(Atom.withReactivity(["storage"]));

/** What is in their Google Drive stays there. */
export const forgetGoogleAtom = Atom.runtime(Layer.empty).fn(
  () => forgetGoogle(),
  {
    reactivityKeys: ["storage", "drive", "projects"],
  },
);
