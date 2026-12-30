// @vitest-environment node
import { DeviceIdSchema } from "@shikanime-studio/vfs/device";
import { Option } from "effect";
import * as fc from "fast-check";
import { describe, expect, it } from "vitest";
import { deviceAt, doorAddress } from "./device-address";
import { deviceOfKind, kindOfDevice } from "./device-drive";
import { deviceName } from "./this-device";

const id = fc.uuid().map((id) => DeviceIdSchema.make(id));

describe("the address of a door", () => {
  it("says which device it is of, by a socket to the same site", async () => {
    const name = fc.string({ minLength: 1, maxLength: 60, unit: "grapheme" });
    const site = fc.webUrl().map((url) => new URL(url).origin);
    await fc.assert(
      fc.property(
        site,
        id,
        name.filter((name) => name.length <= 60),
        (site, id, name) => {
          const address = doorAddress(site, { id, name });
          expect(deviceAt(address)).toEqual(Option.some({ id, name }));
          expect(address.replace(/^ws/, "http").startsWith(site)).toBe(true);
        },
      ),
    );
  });

  it("is of no device when anything else is in it", async () => {
    await fc.assert(
      fc.property(fc.webUrl({ withQueryParameters: true }), (address) => {
        expect(deviceAt(address)).toEqual(Option.none());
      }),
    );
  });
});

describe("the kind of a folder of a device", () => {
  it("finds the device again, and none for another kind", async () => {
    await fc.assert(
      fc.property(id, fc.string(), (id, other) => {
        expect(deviceOfKind(kindOfDevice(id))).toEqual(Option.some(id));
        fc.pre(!other.startsWith("device-"));
        expect(deviceOfKind(other)).toEqual(Option.none());
      }),
    );
  });
});

describe("the name of a device", () => {
  it("is one that the room takes, whatever the browser says", async () => {
    await fc.assert(
      fc.property(fc.string(), (userAgent) => {
        const { length } = deviceName(userAgent);
        expect(length).toBeGreaterThan(0);
        expect(length).toBeLessThanOrEqual(60);
      }),
    );
  });
});
