import type { FoundPeople } from "@shikanime-studio/images";
import type { Blemish } from "@shikanime-studio/people";
import type { Findings } from "./shoot";
import { Effect } from "effect";
import { faceAreasOf, openEyesOf } from "./eyes";
import { lightOf } from "./light";
import { lookOf } from "./likeness";
import { sharpnessOf } from "./sharpness";

/**
 * What a picture of a photo says of it. With people in it, it is their faces
 * that have to be sharp: one of them is enough, as the others can stand further
 * back. `people` is nothing when no one looked for them.
 */
export function findingsOf(
  picture: Blemish.Picture,
  people: Pick<FoundPeople, "outlines"> | null,
  digest: string,
): Findings {
  const { width, height } = picture;
  const faces = people ? faceAreasOf(people, picture) : [];
  const sharp = faces
    .map((area) => sharpnessOf(picture, area))
    .filter((sharpness) => sharpness !== null);
  return {
    sharpness: sharp.length > 0 ? Math.max(...sharp) : sharpnessOf(picture),
    eyes: people && openEyesOf(people, picture),
    light: lightOf(picture),
    look: lookOf(picture),
    ...{ ratio: width / height, digest },
  };
}

/** Tells whether two files are the same, whatever their names are. */
export const digestOf = (file: Blob) =>
  Effect.tryPromise(async () => {
    const hash = await crypto.subtle.digest(
      "SHA-256",
      await file.arrayBuffer(),
    );
    return Array.from(new Uint8Array(hash), (byte) =>
      byte.toString(16).padStart(2, "0"),
    ).join("");
  });
