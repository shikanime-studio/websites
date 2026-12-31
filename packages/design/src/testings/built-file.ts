import { readFile } from "node:fs/promises";
import { fileURLToPath } from "node:url";
import { expect } from "vitest";

const layout = /[\s"'\\]/g;
const lastComma = /,(?=[)\]}])/g;

/** What is left of a text without what a formatter may change in it. */
const unformatted = (text: string) =>
  text.replaceAll(layout, "").replaceAll(lastComma, "").toLowerCase();

/**
 * Checks that a file that a script builds is up to date, however `nix fmt` has
 * laid it out. Vitest writes it again with `--update`.
 */
export async function expectBuilt(text: string, file: URL): Promise<void> {
  const path = fileURLToPath(file);
  const written = await readFile(path, "utf8").catch(() => "");
  if (unformatted(written) === unformatted(text)) return;
  await expect(text).toMatchFileSnapshot(path);
}
