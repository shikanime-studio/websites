import type { ExportOptions } from "./formats";
import * as fc from "fast-check";
import { ColorSpaceIdSchema } from "./color-space";
import {
  DepthSchema,
  ExportFormatSchema,
  LayersSchema,
  LightRangeSchema,
  LossSchema,
  NotesSchema,
  SharpeningSchema,
} from "./formats";
import { ResizeSchema } from "./resize";

/** Options as someone may have left them, also those a format can't do. */
export const anyOptions: fc.Arbitrary<ExportOptions> = fc.record(
  {
    type: fc.constantFrom(...ExportFormatSchema.literals),
    quality: fc.double({ min: 0, max: 1, noNaN: true }),
    longEdge: fc.integer({ min: 1, max: 20_000 }),
    resize: fc.record({
      by: fc.constantFrom(...ResizeSchema.fields.by.literals),
      to: fc.double({ min: 0.1, max: 20_000, noNaN: true }),
    }),
    resolution: fc.integer({ min: 1, max: 9999 }),
    notes: fc.constantFrom(...NotesSchema.literals),
    sharpening: fc.constantFrom(...SharpeningSchema.literals),
    depth: fc.constantFrom(...DepthSchema.literals),
    space: fc.constantFrom(...ColorSpaceIdSchema.literals),
    range: fc.constantFrom(...LightRangeSchema.literals),
    headroom: fc.double({ min: 1, max: 4, noNaN: true }),
    loss: fc.constantFrom(...LossSchema.literals),
    layers: fc.constantFrom(...LayersSchema.literals),
  },
  { requiredKeys: ["type", "quality"] },
);
