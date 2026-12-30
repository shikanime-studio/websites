import type { DeviceId, OpenDevice } from "@shikanime-studio/vfs/device";
import type { Effect as EffectOf } from "effect";
import type { Drive } from "../drive/drives";
import {
  DeviceIdSchema,
  dialDevice,
  openDevice,
} from "@shikanime-studio/vfs/device";
import { Effect, Option, Schema, Scope } from "effect";
import { SITE } from "../config";
import { askRoom } from "./device-calls";

const dial = (device: DeviceId) =>
  dialDevice((offer) => askRoom((room) => room("ring", { device, offer })));

type Unreached = EffectOf.Error<ReturnType<typeof dial>>;

/** For as long as the page is open, as what has the photos is too. */
const pageScope = Scope.makeUnsafe();
const opened = new Map<DeviceId, OpenDevice<Unreached>>();

/** Another device. One connection is for all that asks it. */
export function deviceOf(id: DeviceId): OpenDevice<Unreached> {
  const before = opened.get(id);
  if (before) return before;
  const device = Effect.runSync(Scope.provide(openDevice(dial(id)), pageScope));
  opened.set(id, device);
  return device;
}

const Prefix = "device-";
const readId = Schema.decodeUnknownOption(DeviceIdSchema);

/** What the folders of a device are kept with, to find them again. */
export const kindOfDevice = (id: DeviceId): string => `${Prefix}${id}`;

/** The device that such a folder is of, if it is of one. */
export const deviceOfKind = (kind: string): Option.Option<DeviceId> =>
  kind.startsWith(Prefix) ? readId(kind.slice(Prefix.length)) : Option.none();

/** The folders of another device, as a drive that one can only look at. */
export const deviceDrive = (id: DeviceId, name: string = id): Drive => ({
  id: kindOfDevice(id),
  name,
  page: SITE,
  order: 0,
  files: Effect.sync(() => deviceOf(id).vfs),
  prepare: Effect.void,
  connect: Effect.void,
  disconnect: Effect.void,
  isRenewed: false,
  isDirect: true,
  says: {
    notConnected: "devices.silent",
    signedOut: "devices.silent",
    silent: "devices.silent",
  },
});
