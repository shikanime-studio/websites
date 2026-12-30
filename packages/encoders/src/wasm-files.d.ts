/** Where the encoders are, and what is used of the script that starts one. */

export interface AvifOptions {
  readonly quality: number;
  readonly qualityAlpha: number;
  readonly denoiseLevel: number;
  readonly tileRowsLog2: number;
  readonly tileColsLog2: number;
  readonly speed: number;
  /** 1 keeps a quarter of the color, and 3 all of it. */
  readonly subsample: number;
  readonly chromaDeltaQ: boolean;
  readonly sharpness: number;
  readonly enableSharpYUV: boolean;
  readonly tune: number;
  readonly bitDepth: number;
}

interface AvifModule {
  encode: (
    pixels: Uint8Array,
    width: number,
    height: number,
    options: AvifOptions,
  ) => Uint8Array<ArrayBuffer> | null;
}

export declare const avifFactory: (options: {
  readonly noInitialRun: boolean;
  readonly onAbort: () => never;
  readonly instantiateWasm: (
    imports: WebAssembly.Imports,
    started: (instance: WebAssembly.Instance) => void,
  ) => WebAssembly.Exports;
}) => Promise<AvifModule>;
export declare const avifUrl: string;
export declare const jxlUrl: string;
