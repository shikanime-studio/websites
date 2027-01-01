import type { UnreadablePhoto } from "../errors";
import type { ReadBytes } from "./embedded-jpeg";
import type { SensorProblem } from "./sensor/sensor";
import type { ImageSource } from "./source";
import { Effect } from "effect";
import { checkArw } from "./arw/arw-check";
import { checkRaf } from "./raf/raf-check";
import { readBytes } from "./source";

type Check = <E>(
  read: ReadBytes<E>,
  fileLength: number,
) => Effect.Effect<SensorProblem | null, E>;

const Checks: Readonly<Record<string, Check>> = {
  "image/x-fujifilm-raf": checkRaf,
  "image/x-sony-arw": checkArw,
};

/**
 * Why the sensor data of a photo can't be used, as far as a few small reads can
 * tell. So `null` doesn't promise that they can: some damage only shows once
 * all pixels are read.
 */
export const checkRaw = ({
  file,
  mimeType,
}: ImageSource): Effect.Effect<SensorProblem | null, UnreadablePhoto> => {
  const check = Checks[mimeType ?? ""];
  if (!check) return Effect.succeed(null);
  return check(
    ({ start, end }) =>
      Effect.map(
        readBytes(file.slice(start, end)),
        (bytes) => new DataView(bytes),
      ),
    file.size,
  );
};
