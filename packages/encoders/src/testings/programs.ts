import { readFile } from "node:fs/promises";

/** Programs from the disk, where there is no server to ask for them. */
export const programAt = async (path: string): Promise<WebAssembly.Module> => {
  const file = new URL(import.meta.resolve(path));
  return WebAssembly.compile(new Uint8Array(await readFile(file)));
};
