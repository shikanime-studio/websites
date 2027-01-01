import type { FolderFile } from "./folder";
import { Buffer } from "node:buffer";

/** As cameras write it in EXIF. */
const Written = /(\d{4}:\d\d:\d\d) \d\d:\d\d:\d\d/g;

/** The same photo, as if the camera took it at another time of that day. */
export function takenAt(
  { bytes }: FolderFile,
  name: string,
  time: string,
): FolderFile {
  const dated = Buffer.from(bytes)
    .toString("latin1")
    .replaceAll(Written, (_, day: string) => `${day} ${time}`);
  return { name, bytes: Buffer.from(dated, "latin1") };
}
