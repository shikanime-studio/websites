import type { AppName } from "@shikanime-studio/design/ports";
import {
  developmentPorts,
  developmentSite,
} from "@shikanime-studio/design/ports";
import * as fc from "fast-check";
import { expect, it } from "vitest";
import { studioBrowserTests, unattended } from "./playwright";

const apps = fc.constantFrom(...(Object.keys(developmentPorts) as AppName[]));

it("opens the pages of the server it starts", async () => {
  await fc.assert(
    fc.property(apps, fc.string(), (app, command) => {
      const { use, webServer } = studioBrowserTests({ app, command });
      const url = developmentSite(app);
      expect(use?.baseURL).toBe(url);
      expect(webServer).toMatchObject({ command, url });
    }),
  );
});

it("lets an app add to how its pages are opened, and change the rest", () => {
  const { fullyParallel, use, workers } = studioBrowserTests({
    app: "fade",
    fullyParallel: false,
    use: { timezoneId: "Europe/Paris" },
    workers: 1,
  });
  expect(use).toMatchObject({
    baseURL: developmentSite("fade"),
    timezoneId: "Europe/Paris",
  });
  expect(fullyParallel).toBe(false);
  expect(workers).toBe(1);
});

it("waits for longer where nobody watches", () => {
  const [here, there] = [unattended({}), unattended({ CI: "true" })];
  expect(there.timeout).toBeGreaterThan(here.timeout);
  expect(there.expect.timeout).toBeGreaterThan(here.expect.timeout);
  expect([here.retries, there.retries]).toEqual([0, 1]);
});
