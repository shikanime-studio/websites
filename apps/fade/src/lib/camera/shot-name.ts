import type { cameraOf } from "@shikanime-studio/images";

/**
 * What a photo of a camera is called: after the camera and the time. Cameras
 * count their files each in their own way, and one name with two endings is one
 * photo here. So the RAW and the JPEG of a shot are together, and two cameras
 * are never mixed.
 */

type Shot = Pick<ReturnType<typeof cameraOf>, "model" | "takenAt">;

const Taken = /^(\d{4}):(\d\d):(\d\d) (\d\d):(\d\d):(\d\d)$/;
/** A clock that was never set says zeros. */
const Unset = /^0000|:00:\d\d |:00 /;
const Ending = /\.[^.]*$/;
/** What a file can't have in its name everywhere. */
const Unusual = /[^\p{L}\p{N} .-]+/gu;

/** The time as a file can have it, in the order that sorts by it. */
function timeIn(text: string): string | null {
  const parts = Unset.test(text) ? null : Taken.exec(text);
  if (!parts) return null;
  const [, year, month, day, hour, minute, second] = parts;
  return `${year}-${month}-${day} ${hour}-${minute}-${second}`;
}

const Named = /^(.+) \d{4}-\d\d-\d\d \d\d-\d\d-\d\d(?: \(\d+\))?(?:\.[^.]*)?$/;

/** The camera in such a name. Nothing when the name is another one. */
export const cameraIn = (name: string): string | null =>
  Named.exec(name)?.[1] ?? null;

/** The one of these that the camera of this photo took last before it. */
export function lastAlike(name: string, before: readonly string[]) {
  const camera = cameraIn(name);
  if (camera === null) return null;
  return before.filter((one) => cameraIn(one) === camera).at(-1) ?? null;
}

/** The name for a file that came as `name`. It stays if nothing is known. */
export function shotName(name: string, { model = "", takenAt = "" }: Shot) {
  const camera = model.replace(Unusual, "-").trim();
  if (camera === "") return name;
  const time = timeIn(takenAt);
  const ending = Ending.exec(name)?.[0] ?? "";
  return time === null ? `${camera} ${name}` : `${camera} ${time}${ending}`;
}
