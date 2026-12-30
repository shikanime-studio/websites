import type { Result } from "effect";
import type { UnreadablePhoto } from "../errors";
import type { ImageDataView } from "./img";
import type { SensorImage, SensorProblem } from "./sensor/sensor";
import type { ImageSource } from "./source";
import { Effect } from "effect";
import { ArwDataView } from "./arw/arw";
import { readArwSensor } from "./arw/arw-sensor";
import { RafDataView } from "./raf/raf";
import { readRafSensor } from "./raf/raf-sensor";
import { readBytes } from "./source";

/** A file with sensor data, of any camera. */
export interface RawImage {
  readonly view: ImageDataView;
  readonly readSensor: () => Result.Result<SensorImage, SensorProblem>;
}

/** The files with sensor data that can be opened, by their media type. */
const Formats: Readonly<Record<string, (bytes: ArrayBuffer) => RawImage>> = {
  "image/x-fujifilm-raf": (bytes) => {
    const view = new RafDataView(bytes);
    return { view, readSensor: () => readRafSensor(view) };
  },
  "image/x-sony-arw": (bytes) => {
    const view = new ArwDataView(bytes);
    return { view, readSensor: () => readArwSensor(view) };
  },
};

/** `null` for a file that is not a RAW one. */
export const openRawImage = ({
  file,
  mimeType,
}: ImageSource): Effect.Effect<RawImage | null, UnreadablePhoto> => {
  const open = Formats[mimeType ?? ""];
  return open ? Effect.map(readBytes(file), open) : Effect.succeed(null);
};
