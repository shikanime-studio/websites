import * as fc from "fast-check";
import { expect, it } from "vitest";
import { isPushAddress } from "./device-schema";

const services = [
  "fcm.googleapis.com",
  "updates.push.services.mozilla.com",
  "web.push.apple.com",
  "notify.windows.com",
];
const service = fc.constantFrom(...services);
const path = fc.webPath();

it("takes an address of each browser's push service", async () => {
  await fc.assert(
    fc.property(service, path, (host, path) => {
      expect(isPushAddress(`https://${host}/${path}`)).toBe(true);
    }),
  );
});

it("takes no other, however close it looks", async () => {
  await fc.assert(
    fc.property(
      service,
      path,
      fc.domain(),
      fc.constantFrom(
        (host: string) => `http://${host}`,
        (host: string) => `https://${host}:8443`,
        (host: string) => `https://me:secret@${host}`,
        (host: string, other: string) => `https://${host}.${other}`,
        (host: string, other: string) => `https://${host}@${other}`,
        (host: string, other: string) => `https://${other}/${host}`,
        (host: string) => `https://not${host}`,
        (host: string) => host,
      ),
      (host, path, other, write) => {
        expect(isPushAddress(`${write(host, other)}/${path}`)).toBe(false);
      },
    ),
  );
});
