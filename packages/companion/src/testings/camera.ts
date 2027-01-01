import {
  mkdirSync,
  mkdtempSync,
  renameSync,
  rmSync,
  writeFileSync,
} from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";

/** A camera for tests, which `gphoto2.ts` finds on a computer that has it. */
export interface TestCamera {
  readonly folder: string;
  readonly plugIn: (model: string) => void;
  readonly pullOut: () => void;
  /** Takes its time to open, as real ones do. */
  readonly openSlowly: () => void;
  /** Another program has it, or no longer. */
  readonly take: () => void;
  readonly giveBack: () => void;
  /** Presses the shutter, which makes this file. */
  readonly press: (name: string, bytes: Uint8Array) => void;
}

export function makeCamera(): TestCamera {
  const folder = mkdtempSync(join(tmpdir(), "studio-camera-"));
  const [model, taken] = [join(folder, "model"), join(folder, "taken")];
  const shots = join(folder, "shots");
  mkdirSync(shots);
  return {
    folder,
    plugIn: (name) => writeFileSync(model, name),
    pullOut: () => rmSync(model, { force: true }),
    openSlowly: () => writeFileSync(join(folder, "slow"), ""),
    take: () => writeFileSync(taken, ""),
    giveBack: () => rmSync(taken, { force: true }),
    press: (name, bytes) => {
      // Never there in part, as it is looked for all the time.
      writeFileSync(join(shots, `.${name}`), bytes);
      renameSync(join(shots, `.${name}`), join(shots, name));
    },
  };
}
