import type { ExportOptions } from "./formats";
import * as fc from "fast-check";
import { ColorSpaceIdSchema } from "./color-space";
import {
  DepthSchema,
  ExportFormatSchema,
  LightRangeSchema,
  LossSchema,
} from "./formats";

/** Options as someone may have left them, also those a format can't do. */
export const anyOptions: fc.Arbitrary<ExportOptions> = fc.record(
  {
    type: fc.constantFrom(...ExportFormatSchema.literals),
    quality: fc.double({ min: 0, max: 1, noNaN: true }),
    longEdge: fc.integer({ min: 1, max: 20_000 }),
    depth: fc.constantFrom(...DepthSchema.literals),
    space: fc.constantFrom(...ColorSpaceIdSchema.literals),
    range: fc.constantFrom(...LightRangeSchema.literals),
    headroom: fc.double({ min: 1, max: 4, noNaN: true }),
    loss: fc.constantFrom(...LossSchema.literals),
  },
  { requiredKeys: ["type", "quality"] },
);
