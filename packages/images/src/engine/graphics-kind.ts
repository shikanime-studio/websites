import { Schema } from "effect";

/** What a browser draws with: WebGPU, or WebGL where it has no WebGPU. */
export const GraphicsKindSchema = Schema.Literals(["webgpu", "webgl"]);
export type GraphicsKind = typeof GraphicsKindSchema.Type;

/** Whether its shaders can do more than draw, which those of WebGL cannot. */
export const canCompute = (kind: GraphicsKind): boolean => kind === "webgpu";
