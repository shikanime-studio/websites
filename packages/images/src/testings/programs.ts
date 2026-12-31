import { readFile } from "node:fs/promises";

const onDisk = /^\/@fs/;

/** Gives an encoder its program from the disk, as there is no server. */
export const fetchFromDisk = async (url: string): Promise<Response> =>
  new Response(new Uint8Array(await readFile(url.replace(onDisk, ""))));
