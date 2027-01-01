import { mkdirSync, writeFileSync } from "node:fs";
import { join } from "node:path";

/** Leaves in the folder for settings what an earlier sign-in gave. */
export function keepSignIn(base: string, key: string) {
  const folder = join(base, "shikanime-studio");
  mkdirSync(folder, { recursive: true });
  const kept = JSON.stringify({ key, renewal: null });
  writeFileSync(join(folder, "sign-in.json"), kept);
}
