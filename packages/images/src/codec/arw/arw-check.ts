import type { ReadBytes } from "../embedded-jpeg";
import type { SensorProblem } from "../sensor/sensor";
import { Effect, Result } from "effect";
import { ArwTag, isLittle } from "./arw";
import { directoryAt, HeadLength } from "./arw-preview";
import { storageOf } from "./arw-sensor";

/** What two small reads can tell to be wrong with the sensor data of an ARW. */
export const checkArw = Effect.fnUntraced(function* <E>(
  read: ReadBytes<E>,
  fileLength: number,
): Effect.fn.Return<SensorProblem | null, E> {
  const head = yield* read({ start: 0, end: HeadLength });
  if (head.byteLength < 8) return "malformed";
  const main = yield* directoryAt(
    read,
    head,
    head.getUint32(4, isLittle(head)),
  );
  if (!main) return null;
  const [start] = main.tags.get(ArwTag.subDirectories) ?? [];
  if (!start) return "compressed";
  const sensor = yield* directoryAt(read, head, start);
  if (!sensor) return null;
  const [width] = sensor.tags.get(ArwTag.width) ?? [];
  const [height] = sensor.tags.get(ArwTag.height) ?? [];
  if (!width || !height) return "malformed";
  const storage = storageOf(sensor.tags, { width, height }, fileLength);
  return Result.isFailure(storage) ? storage.failure : null;
});
