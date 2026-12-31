import * as QuietRpc from "@shikanime-studio/std/rpc";
import { Schema } from "effect";
import { RpcGroup, RpcSerialization } from "effect/rpc";
import { EntrySchema } from "../entry";
import { ReadErrors } from "../errors";

/**
 * What devices of one person say to each other, and to the room where they
 * meet. The room only passes on how to reach a device: files go straight from
 * one to the other.
 */

/** The folder that holds all that a device shows. */
export const DeviceRoot = "";

/** What a browser calls itself, kept there and nowhere else. */
export const DeviceIdSchema = Schema.String.check(
  Schema.isPattern(/^[\w-]{1,64}$/),
).pipe(Schema.brand("DeviceId"));
export type DeviceId = typeof DeviceIdSchema.Type;

/** A device that is open now, and lets the others of its owner in. */
export const DeviceSchema = Schema.Struct({
  id: DeviceIdSchema,
  /** As its owner would know it: `Chrome, macOS`. */
  name: Schema.NonEmptyString.check(Schema.isMaxLength(60)),
});
export type Device = typeof DeviceSchema.Type;

/** How a browser says where it can be reached, in its own words (SDP). */
const KiB = 1024;
const Reach = Schema.NonEmptyString.check(Schema.isMaxLength(64 * KiB));

/** The device is not open now, or lets nobody in any more. */
export class DeviceAway extends Schema.TaggedError<DeviceAway>()(
  "DeviceAway",
  {},
) {}

/** Both devices are there, and no way leads from one to the other. */
export class DeviceUnreachable extends Schema.TaggedError<DeviceUnreachable>()(
  "DeviceUnreachable",
  {},
) {}

/** What the room of a person is asked, by a page of theirs. */
export const roomCalls = RpcGroup.make(
  QuietRpc.make("devices", { success: Schema.Array(DeviceSchema) }),
  /** Rings at a device, and gives what it answers. */
  QuietRpc.make("ring", {
    payload: { device: DeviceIdSchema, offer: Reach },
    success: Reach,
    error: DeviceAway,
  }),
);

/** What the room asks a device that lets others in, over its socket. */
export const doorCalls = RpcGroup.make(
  QuietRpc.make("open", { payload: { offer: Reach }, success: Reach }),
);

const Count = Schema.Int.check(Schema.isGreaterThanOrEqualTo(0));
const byId = { id: Schema.String };
const ReadError = Schema.Union(ReadErrors);

/** What one device asks another. It can look, and change nothing. */
export const deviceCalls = RpcGroup.make(
  QuietRpc.make("list", {
    payload: byId,
    success: Schema.Array(EntrySchema),
    error: ReadError,
  }),
  QuietRpc.make("stat", {
    payload: byId,
    success: EntrySchema,
    error: ReadError,
  }),
  QuietRpc.make("read", {
    payload: {
      ...byId,
      part: Schema.optionalKey(Schema.Struct({ offset: Count, length: Count })),
    },
    success: Schema.Uint8Array,
    error: ReadError,
    stream: true,
  }),
);

/** Photos are bytes, and stay so on their way. */
export const layerDeviceSerialization = RpcSerialization.layerSchemaBinary();
