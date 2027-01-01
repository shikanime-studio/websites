import {
  copyFileSync,
  existsSync,
  mkdirSync,
  readdirSync,
  readFileSync,
  renameSync,
} from "node:fs";
import { join } from "node:path";
import process from "node:process";
import { setInterval, setTimeout } from "node:timers";

/**
 * Stands in for gPhoto2, with a camera that is a folder: `model` names it,
 * `taken` is there while another program has it, `slow` when it opens late, and
 * what comes into `shots` is what it takes. The words are those of gPhoto2
 * 2.5.32. Node runs this file as it is.
 */

const Often = 20;
const Slow = 1000;
const [, , camera = "", ...asked] = process.argv;
const model = join(camera, "model");
const shots = join(camera, "shots");

const say = (line: string) => process.stdout.write(`${line}\n`);

const detect = () => {
  say("Model                          Port            ");
  say("-".repeat(58));
  if (!existsSync(model)) return;
  say(`${readFileSync(model, "utf8").padEnd(30)} ${"usb:001,004".padEnd(16)}`);
};

const download = (name: string) => {
  const unfinished = `tmpfile${String(process.hrtime.bigint())}`;
  copyFileSync(join(shots, name), unfinished);
  say(`Saving file as ${name}`);
  renameSync(unfinished, name);
};

const wait = () => {
  if (existsSync(join(camera, "taken"))) process.exit(1);
  mkdirSync(shots, { recursive: true });
  const known = new Set(readdirSync(shots));
  if (asked.includes("--debug")) {
    process.stderr.write(
      "0.338159 camera_wait_for_event       (2): waiting for events timeout 1000 ms\n",
    );
  }
  setInterval(() => {
    if (!existsSync(model)) process.exit(1);
    for (const name of readdirSync(shots).toSorted()) {
      if (known.has(name) || name.startsWith(".")) continue;
      known.add(name);
      download(name);
    }
  }, Often);
};

if (asked.includes("--auto-detect")) detect();
// Without `--keep`, the real one would delete the photo from the card.
else if (asked.includes("--keep")) {
  setTimeout(wait, existsSync(join(camera, "slow")) ? Slow : 0);
}
