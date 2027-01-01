import { readFile } from "node:fs/promises";
import { fileURLToPath } from "node:url";
import { isDeepStrictEqual } from "node:util";
import { expect, it } from "vitest";
import { told } from "./told";

it("is what the program in Rust has", async () => {
  const path = fileURLToPath(
    new URL("../program/src/mcp/told.json", import.meta.url),
  );
  const text = `${JSON.stringify(told, null, 2)}\n`;
  const written: unknown = JSON.parse(await readFile(path, "utf8"));
  if (isDeepStrictEqual(written, JSON.parse(text))) return;
  // After a change to a tool, `pnpm vitest run told -u` writes it, then `nix fmt`.
  await expect(text).toMatchFileSnapshot(path);
});
