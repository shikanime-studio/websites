import type { Socket } from "node:net";
import type { Shot, Talk } from "./makers";
import { once } from "node:events";
import { mkdtempSync, renameSync, rmSync, writeFileSync } from "node:fs";
import { createServer } from "node:net";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { setTimeout } from "node:timers";
import { makers } from "./makers";
import { speaking } from "./ptp";

/**
 * A camera for tests. The companion finds it in its folder, as `stand_in.rs`
 * has it, and speaks with it as over USB.
 */
export interface TestCamera {
  readonly folder: string;
  /** With the maker first, such as `Sony ILCE-7CM2`. */
  readonly plugIn: (model: string) => void;
  readonly pullOut: () => void;
  /** Takes its time to open, as real ones do. */
  readonly openSlowly: () => void;
  /** Is set to only lend its card. */
  readonly lendCard: () => void;
  /** Another program has it, or no longer. */
  readonly take: () => void;
  readonly giveBack: () => void;
  /** Presses the shutter, which makes this file. */
  readonly press: (name: string, bytes: Uint8Array) => void;
}

const Slow = 1000;

const modelIn = (name: string) => name.slice(name.indexOf(" ") + 1);
const makerOf = (model: string) =>
  model.startsWith("Sony") ? makers.Sony : makers.Fujifilm;

export async function makeCamera(): Promise<TestCamera> {
  const folder = mkdtempSync(join(tmpdir(), "studio-camera-"));
  const shots: Shot[] = [];
  const talks = new Map<Socket, Talk>();
  let plugged = "";
  let [isTaken, isSlow, isCard] = [false, false, false];

  const server = createServer((socket) => {
    if (isTaken) return void socket.destroy();
    let isBusy = isSlow;
    setTimeout(() => (isBusy = false), Slow).unref();
    const model = modelIn(plugged);
    const talk = makerOf(plugged).talk(() => ({
      ...{ isBusy, isCard, model, shots },
    }));
    const hear = speaking(talk.reply);
    talks.set(socket, talk);
    socket.on("data", (part: Uint8Array) => socket.write(hear(part)));
    socket.on("close", () => talks.delete(socket));
    // It is gone in the middle of something when the companion ends.
    socket.on("error", () => talks.delete(socket));
  });
  server.listen(0, "127.0.0.1").unref();
  await once(server, "listening");
  const address = server.address();
  const port = typeof address === "object" ? address?.port : undefined;
  const file = join(folder, "usb.json");

  return {
    folder,
    plugIn: (name) => {
      plugged = name;
      const { vendor, product } = makerOf(name);
      // Never there in part, as it is looked for all the time.
      const about = { vendor, port, product: product(modelIn(name)) };
      writeFileSync(`${file}.new`, JSON.stringify(about));
      renameSync(`${file}.new`, file);
    },
    pullOut: () => {
      rmSync(file, { force: true });
      for (const socket of talks.keys()) socket.destroy();
    },
    openSlowly: () => (isSlow = true),
    lendCard: () => (isCard = true),
    take: () => (isTaken = true),
    giveBack: () => (isTaken = false),
    press: (name, bytes) => {
      shots.push({ name, bytes });
      for (const [socket, talk] of talks) socket.write(talk.pressed());
    },
  };
}
