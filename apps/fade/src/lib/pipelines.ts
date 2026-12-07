import {
  createHistogramComputePipeline,
  createHistogramNormalizePipeline,
  createImagePipeline,
  createRawPipeline,
  createThumbnailPipeline,
} from "@shikanime-studio/images";
import { Effect } from "effect";
import { make } from "effect/reactivity/Atom";
import { gpuDeviceAtom, gpuFormatAtom } from "./gpu-graph";

/** The graph owns *when* a pipeline exists; the image package owns *how*. */

export const thumbnailPipelineAtom = make((get) =>
  Effect.gen(function* () {
    const device = yield* get.result(gpuDeviceAtom);
    if (!device) return null;
    return createThumbnailPipeline(device);
  }),
);

export const histogramComputePipelineAtom = make((get) =>
  Effect.gen(function* () {
    const device = yield* get.result(gpuDeviceAtom);
    if (!device) return null;
    return createHistogramComputePipeline(device);
  }),
);

export const histogramNormalizePipelineAtom = make((get) =>
  Effect.gen(function* () {
    const device = yield* get.result(gpuDeviceAtom);
    if (!device) return null;
    return createHistogramNormalizePipeline(device);
  }),
);

/**
 * The preview pipeline for the current device and swap-chain format. Building
 * it is synchronous, so it belongs to the graph rather than to a component's
 * render path; a device or format change re-evaluates the atom.
 */
export const imageRenderPipelineAtom = make((get) =>
  Effect.gen(function* () {
    const device = yield* get.result(gpuDeviceAtom);
    const format = yield* get.result(gpuFormatAtom);
    if (!device || !format) return null;
    return createImagePipeline(device, format);
  }),
);

/** The same contract for the RAW preview, which draws without blending. */
export const rawRenderPipelineAtom = make((get) =>
  Effect.gen(function* () {
    const device = yield* get.result(gpuDeviceAtom);
    const format = yield* get.result(gpuFormatAtom);
    if (!device || !format) return null;
    return createRawPipeline(device, format);
  }),
);
