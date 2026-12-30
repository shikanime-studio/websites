import type { Device } from "@shikanime-studio/vfs/device";
import type { Option } from "effect";
import { DeviceSchema } from "@shikanime-studio/vfs/device";
import { Schema } from "effect";

/** Where pages and the room of a person talk, below the site of Fade. */
export const DevicesPath = "/api/devices";

const readDevice = Schema.decodeUnknownOption(DeviceSchema);

/** The address of the socket that a device keeps open, `wss:` and all. */
export const doorAddress = (site: string, { id, name }: Device): string => {
  const url = new URL(DevicesPath, site);
  url.protocol = url.protocol === "https:" ? "wss:" : "ws:";
  url.search = new URLSearchParams({ id, name }).toString();
  return url.href;
};

/** The device that such an address is for. */
export const deviceAt = (address: string): Option.Option<Device> =>
  readDevice(Object.fromEntries(new URL(address).searchParams));
