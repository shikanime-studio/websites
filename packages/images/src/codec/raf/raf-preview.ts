import type { FindJpeg } from "../embedded-jpeg";
import { Effect } from "effect";
import { CfaLength, RafDataView } from "./raf";

/** Up to the last offset in the header of a RAF. */
const HeaderLength = CfaLength + 4;

/** The header says where it is. The JPEG itself says how to turn it. */
export const findRafJpeg: FindJpeg = (read) =>
  Effect.map(
    read({ start: 0, end: HeaderLength }),
    ({ buffer, byteOffset, byteLength }) =>
      byteLength === HeaderLength
        ? new RafDataView(buffer, byteOffset, byteLength).getJpegRange()
        : null,
  );
