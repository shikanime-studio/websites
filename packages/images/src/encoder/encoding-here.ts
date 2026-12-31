import type { Encoders } from "./picture-encoder";
import { failedWith } from "@shikanime-studio/encoders/errors";
import { Effect } from "effect";

const loading = <A>(load: () => Promise<A>) =>
  Effect.tryPromise({ try: load, catch: failedWith });

/** Encodes in this thread, with programs that are loaded when they are needed. */
export const encodingHere: Encoders = {
  avif: (picture) =>
    Effect.flatMap(
      loading(() => import("@shikanime-studio/encoders/avif")),
      ({ encodeAvif }) => encodeAvif(picture),
    ),
  jxl: (picture) =>
    Effect.flatMap(
      loading(() => import("@shikanime-studio/encoders/jxl")),
      ({ encodeJxl }) => encodeJxl(picture),
    ),
};
