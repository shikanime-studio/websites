import type { CameraState } from "./messages";

/** What gPhoto2 says, and what that means. Nothing in it touches a camera. */

export interface Camera {
  readonly model: string;
  /** Where it is plugged in. */
  readonly port: string;
}

/** A line of its table: the model, filled up with spaces, and the port. */
const Row = /^(\S.*?)\s+(usb:\S+)\s*$/;

/** The cameras on a cable, in the order in which they are listed. */
export const camerasIn = (table: string): ReadonlyArray<Camera> =>
  table.split("\n").flatMap((line) => {
    const [, model, port] = Row.exec(line) ?? [];
    return model !== undefined && port !== undefined ? [{ model, port }] : [];
  });

/** The makers whose files Fade reads in full. */
const Known = /^(?:Sony|Fuji)/;
/** One that only lends its card. Phones say so too. */
const CardOnly = /\bMTP\b/;

const isReady = ({ model }: Camera) => !CardOnly.test(model);

/**
 * The camera to wait for: one of Sony or Fujifilm before any other. Without one
 * that can be controlled, a Sony that could be if its menu said so.
 */
export const chooseCamera = (
  cameras: ReadonlyArray<Camera>,
): Camera | undefined => {
  const known = cameras.filter(({ model }) => Known.test(model));
  return known.find(isReady) ?? cameras.find(isReady) ?? known[0];
};

/** How it is with the camera before anything was asked of it. */
export const stateOf = (camera: Camera | undefined): CameraState => {
  if (!camera) return { _tag: "searching" };
  const { model } = camera;
  return { _tag: isReady(camera) ? "ready" : "wrongMode", model };
};

/** What keeps a photo after it was sent, and never asks anything. */
export const waitFor = ({ port }: Camera): ReadonlyArray<string> => [
  ...["--port", port, "--capture-tethered"],
  // Without it, gPhoto2 deletes each photo from the card of the camera.
  "--keep",
];

/** With a folder in its name, it would not be where photos wait. */
const Saved = /^Saving file as ([^/\\]+)$/;

/** The file that a line tells of, if it does. */
export const savedIn = (line: string): string | undefined =>
  Saved.exec(line)?.[1];

/** A name of gPhoto2's own: Sony's cameras tell it none. It begins at 0 again. */
const Numbered = /^capt(\d+\.[^.]+)$/;
/** All but the digits, and parts of a second. */
const BesideDigits = /\..*$|\D/g;

/** What a photo is called for good, so that no two are mixed up later. */
export const lastingName = (name: string, savedAt: Date): string => {
  const rest = Numbered.exec(name)?.[1];
  const time = savedAt.toISOString().replace(BesideDigits, "");
  return rest === undefined ? name : `${time}-${rest}`;
};

/** What gPhoto2 calls files that still come from the camera. */
const Unfinished = /^tmpfile/;

/** Whether it is a whole file of the camera, and nothing of this computer. */
export const isPhoto = (name: string): boolean =>
  !name.startsWith(".") && !Unfinished.test(name);
