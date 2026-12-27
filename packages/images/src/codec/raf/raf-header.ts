import type { Analysis, DataReader, Field } from "../analysis";

import {
  CfaHeaderLength,
  CfaHeaderOffset,
  CfaLength,
  CfaOffset,
  JpegImageLength,
  JpegImageOffset,
} from "./raf";

/**
 * The RAF header is the cheapest real case: six big-endian u32 fields at fixed
 * offsets, each pointing at a segment elsewhere in the file. Parsing it is the
 * whole "analysis" step for that container; the CRUD in mutate.ts needs nothing
 * format-specific beyond this descriptor.
 */

const headerField = (id: string, offset: number): Field => ({
  id,
  kind: "u32",
  offset,
  reserved: 4,
  endian: "be",
});

export function analyzeRafHeader(view: DataReader): Analysis {
  const fields = new Map<string, Field>([
    ["jpegImageOffset", headerField("jpegImageOffset", JpegImageOffset)],
    ["jpegImageLength", headerField("jpegImageLength", JpegImageLength)],
    ["cfaHeaderOffset", headerField("cfaHeaderOffset", CfaHeaderOffset)],
    ["cfaHeaderLength", headerField("cfaHeaderLength", CfaHeaderLength)],
    ["cfaOffset", headerField("cfaOffset", CfaOffset)],
    ["cfaLength", headerField("cfaLength", CfaLength)],
  ]);

  const u32 = (id: string): number => {
    const field = fields.get(id);
    return field ? view.getUint32(field.offset, false) : 0;
  };

  return {
    format: "raf",
    byteLength: view.byteLength,
    endian: "be",
    fields,
    segments: [
      {
        id: "jpeg",
        start: u32("jpegImageOffset"),
        length: u32("jpegImageLength"),
        lengthField: "jpegImageLength",
      },
      {
        id: "cfaHeader",
        start: u32("cfaHeaderOffset"),
        length: u32("cfaHeaderLength"),
        lengthField: "cfaHeaderLength",
      },
      {
        id: "cfa",
        start: u32("cfaOffset"),
        length: u32("cfaLength"),
        lengthField: "cfaLength",
      },
    ],
  };
}
