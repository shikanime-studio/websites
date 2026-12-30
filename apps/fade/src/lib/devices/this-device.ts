import type { Device, DeviceId } from "@shikanime-studio/vfs/device";
import { browserOf } from "@shikanime-studio/telemetry/user-agent";
import { DeviceIdSchema, DeviceSchema } from "@shikanime-studio/vfs/device";
import { Option, Schema } from "effect";
import { attempt } from "../attempt";

const Key = "fade-device";
const readId = Schema.decodeUnknownOption(DeviceIdSchema);

/** A name that this browser gave itself. It says nothing of whose it is. */
const newId = (): DeviceId => DeviceIdSchema.make(crypto.randomUUID());

/** Where storage is blocked, it is another one on each visit. */
let known: DeviceId | undefined;

const ownId = (): DeviceId => {
  known ??= attempt(
    () =>
      Option.getOrElse(readId(localStorage.getItem(Key)), () => {
        const id = newId();
        localStorage.setItem(Key, id);
        return id;
      }),
    newId(),
  );
  return known;
};

/** As its owner tells it from their others: `Chrome, macOS`. */
export function deviceName(userAgent: string): string {
  const about = browserOf(userAgent);
  return `${about["user_agent.name"]}, ${about["user_agent.os.name"]}`;
}

/** This browser, as the other devices of the person see it. */
export const thisDevice = (): Device =>
  DeviceSchema.make({ id: ownId(), name: deviceName(navigator.userAgent) });
