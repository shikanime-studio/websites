import * as fc from "fast-check";
import { describe, expect, it } from "vitest";
import { refusalOfSocket } from "./web-socket";

describe("who may open a socket", () => {
  it("is only a page of this site", async () => {
    const site = fc.constantFrom("here", "there", "evil");
    await fc.assert(
      fc.property(
        site,
        fc.option(site),
        fc.constantFrom("websocket", "WebSocket", "h2c", null),
        (here, from, upgrade) => {
          const headers = new Headers();
          if (from) headers.set("origin", `https://${from}.example`);
          if (upgrade) headers.set("upgrade", upgrade);
          const refusal = refusalOfSocket(
            new Request(`https://${here}.example/api`, { headers }),
          );
          const isSocket = upgrade?.toLowerCase() === "websocket";
          expect(refusal?.status).toBe(
            isSocket ? (from === here ? undefined : 403) : 426,
          );
        },
      ),
    );
  });
});
