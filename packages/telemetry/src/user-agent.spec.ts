import * as fc from "fast-check";
import { expect, it } from "vitest";
import { browserOf } from "./user-agent";

const Webkit = "AppleWebKit/537.36 (KHTML, like Gecko)";

it.each([
  [
    "Firefox",
    "Android",
    "Mozilla/5.0 (Android 15; Mobile; rv:9.0) Gecko/9.0 Firefox/9.0",
  ],
  [
    "Chrome",
    "Android",
    `Mozilla/5.0 (Linux; Android 10; K) ${Webkit} Chrome/9.0.0.0 Mobile Safari/537.36`,
  ],
  [
    "Edge",
    "Windows",
    `Mozilla/5.0 (Windows NT 10.0; Win64) ${Webkit} Chrome/8.0.0.0 Safari/537.36 Edg/9.0.0.0`,
  ],
  [
    "Safari",
    "iOS",
    "Mozilla/5.0 (iPhone; CPU iPhone OS 18_5 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/9.5 Mobile/15E148 Safari/604.1",
  ],
  [
    "Safari",
    "macOS",
    "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/9.1 Safari/605.1.15",
  ],
])("knows %s on %s", (name, system, userAgent) => {
  expect(browserOf(userAgent)).toEqual({
    "user_agent.name": name,
    "user_agent.version": "9",
    "user_agent.os.name": system,
  });
});

it("says nothing else of what it is told", async () => {
  await fc.assert(
    fc.property(fc.stringMatching(/^[a-z;() ]*$/), (userAgent) => {
      expect(browserOf(userAgent)).toEqual({
        "user_agent.name": "Other",
        "user_agent.version": "",
        "user_agent.os.name": "Other",
      });
    }),
  );
});
