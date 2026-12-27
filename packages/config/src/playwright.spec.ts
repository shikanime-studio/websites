import * as fc from "fast-check";
import { expect, it } from "vitest";
import { studioBrowserTests } from "./playwright";

const port = fc.integer({ min: 1024, max: 65_535 });

it("opens the pages of the server it starts", () => {
  fc.assert(
    fc.property(port, fc.string(), (number, command) => {
      const { use, webServer } = studioBrowserTests({ port: number, command });
      const url = `http://localhost:${String(number)}`;
      expect(use?.baseURL).toBe(url);
      expect(webServer).toMatchObject({ command, url });
    }),
  );
});

it("lets an app add to how its pages are opened, and change the rest", () => {
  const { fullyParallel, use, workers } = studioBrowserTests({
    port: 3000,
    command: "pnpm dev",
    fullyParallel: false,
    use: { timezoneId: "Europe/Paris" },
    workers: 1,
  });
  expect(use).toMatchObject({
    baseURL: "http://localhost:3000",
    timezoneId: "Europe/Paris",
  });
  expect(fullyParallel).toBe(false);
  expect(workers).toBe(1);
});
