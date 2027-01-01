import type { Messages } from "@shikanime-studio/companion";
import type { Cause } from "effect";
import type { Companion } from "../ask/companion";
import type { Failure } from "../failures";
import { Data } from "effect";

/** A photo as the camera made it. */
export interface Arrival {
  readonly name: string;
  readonly bytes: Uint8Array<ArrayBuffer>;
}

/** How it is with the camera on a cable. */
/* eslint-disable ts/no-empty-object-type -- Data.taggedEnum requires {} members */
export type Camera = Data.TaggedEnum<{
  Off: {};
  /** The program that speaks with it can't be reached. */
  NoProgram: { readonly companion: Companion };
  Told: { readonly state: Messages.CameraState };
  /** A photo is there, and no project that it could go in. */
  NoProject: {};
  /** A photo can't be kept in this browser. It is tried again. */
  NotKept: { readonly cause: Cause.Cause<Failure> };
  /** One that is too large is only on the card. */
  LeftOut: { readonly name: string };
}>;
/* eslint-enable ts/no-empty-object-type */
// eslint-disable-next-line ts/no-redeclare -- Data.taggedEnum pattern: value mirrors the type
export const Camera = Data.taggedEnum<Camera>();

/** Whether photos of every camera that is plugged in come. */
export const isReady = (camera: Camera): boolean =>
  camera._tag === "Told" &&
  camera.state._tag === "found" &&
  camera.state.cameras.every(({ state }) => state === "ready");
