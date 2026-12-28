/**
 * What is used of LiteRT.js. Its own types are left out, as they change those of
 * `Uint8Array` and its like for all code of an app that imports them.
 */

export declare class Tensor {
  constructor(data: Float32Array, shape: readonly number[]);
  data(): Promise<ArrayLike<number | bigint>>;
  delete(): void;
}

interface Model {
  run: (input: Tensor) => Promise<Tensor[]>;
}

export declare function loadAndCompile(
  model: Uint8Array,
  options: { readonly accelerator: "wasm" },
): Promise<Model>;
export declare function loadLiteRt(path: string): Promise<unknown>;
export declare function getGlobalLiteRtPromise(): Promise<unknown> | undefined;

/** What the script of the runtime leaves behind for it. */
export declare const ModuleFactory: (module?: object) => Promise<unknown>;
export declare const wasmUrl: string;
