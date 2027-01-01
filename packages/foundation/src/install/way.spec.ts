import type { Display } from "./way";
import { expect, it } from "vitest";
import { Heard } from "./offers";
import { wayOf } from "./way";

const offered = Heard.Offered({ offer: { prompt: () => undefined } });

it.each([
  [Heard.Nothing(), "browser", "Nowhere"],
  [offered, "browser", "Offered"],
  [Heard.Installed(), "browser", "Installed"],
  [Heard.Nothing(), "app", "Installed"],
  [offered, "app", "Installed"],
  [Heard.Installed(), "app", "Installed"],
] satisfies [Heard, Display, string][])(
  "after %o, in the window of the %s, the way is %s",
  (heard, display, way) => {
    expect(wayOf(heard, display)._tag).toBe(way);
  },
);
