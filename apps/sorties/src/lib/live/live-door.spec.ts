// @vitest-environment node
import { Option } from "effect";
import * as fc from "fast-check";
import { describe, expect, it } from "vitest";
import { livePath, liveTokenOf, refusalOfSocket } from "./live-door";

const token = fc.stringMatching(/^[a-f0-9]{24}$/);

describe("the address of a room", () => {
  it("leads to its sortie, and no other address does", async () => {
    await fc.assert(
      fc.property(token, fc.webPath(), (token, path) => {
        expect(liveTokenOf(livePath(token))).toEqual(Option.some(token));
        expect(liveTokenOf(`${livePath(token)}${path || "/"}`)).toEqual(
          Option.none(),
        );
        expect(liveTokenOf(path)).toEqual(Option.none());
      }),
    );
  });

  it("takes no token that a sortie can't have", async () => {
    await fc.assert(
      fc.property(fc.string(), (text) => {
        fc.pre(!/^[a-f0-9]{24}$/.test(text));
        expect(liveTokenOf(livePath(text))).toEqual(Option.none());
      }),
    );
  });
});

describe("who may open a socket", () => {
  it("is only a page of this site", async () => {
    const site = fc.constantFrom("sorties", "evil", "transfert");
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
