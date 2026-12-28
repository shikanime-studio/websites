import { compile } from "./compile";

/** One worker compiles one effect, and is gone: it can't spoil the next. */
globalThis.onmessage = ({ data }: MessageEvent<unknown>) => {
  globalThis.postMessage(compile(String(data)));
};
