import * as fc from "fast-check";
import { describe, expect, it } from "vitest";
import { channelPair, isSameBytes, joined } from "../testings/channel";
import { PieceSize, piecesOf, socketOf } from "./channel";

/** Around the sizes where another piece begins. */
const size = fc.oneof(
  fc.nat(300_000),
  fc
    .tuple(fc.integer({ min: 0, max: 4 }), fc.integer({ min: -2, max: 2 }))
    .map(([pieces, more]) => Math.max(0, pieces * (PieceSize - 1) + more)),
);
const said = size.chain((length) =>
  fc
    .nat(255)
    .map((first) => Uint8Array.from({ length }, (_, at) => first + at * 7)),
);

describe("piecesOf", () => {
  it("cuts nothing off, and marks only the last piece", async () => {
    await fc.assert(
      fc.asyncProperty(said, async (data) => {
        const pieces = piecesOf(data);
        expect(pieces.every(({ length }) => length <= PieceSize)).toBe(true);
        expect(pieces.map(([mark]) => mark)).toEqual(
          pieces.map((_, at) => (at === pieces.length - 1 ? 1 : 0)),
        );
        const all = await joined(pieces.map((piece) => piece.subarray(1)));
        expect(isSameBytes(all, data)).toBe(true);
      }),
      { numRuns: 30 },
    );
  });
});

describe("socketOf", () => {
  it("hears all that is said, in order, also before it listens", async () => {
    await fc.assert(
      fc.asyncProperty(
        fc.array(said, { minLength: 1, maxLength: 5 }),
        fc.nat(5),
        async (messages, late) => {
          const { here, there } = channelPair();
          const [mouth, ear] = [socketOf(here), socketOf(there)];
          for (const message of messages) mouth.send(message);
          for (let turn = 0; turn < late; turn += 1) {
            await new Promise((resolve) => setTimeout(resolve));
          }
          const heard: Uint8Array[] = [];
          await new Promise<void>((resolve) =>
            ear.addEventListener("message", ({ data }) => {
              if (data instanceof Uint8Array) heard.push(data);
              if (heard.length === messages.length) resolve();
            }),
          );
          const isSame = heard.map((data, at) =>
            isSameBytes(data, messages[at]!),
          );
          expect(isSame).toEqual(messages.map(() => true));
        },
      ),
      { numRuns: 30 },
    );
  });

  it("hangs up on what no Fade says", async () => {
    await fc.assert(
      fc.asyncProperty(
        fc.oneof(fc.string(), fc.constant(new ArrayBuffer(0)), fc.integer()),
        async (data) => {
          const { here } = channelPair();
          const socket = socketOf(here);
          const closed = new Promise<void>((resolve) =>
            socket.addEventListener("close", () => resolve()),
          );
          here.dispatchEvent(new MessageEvent("message", { data }));
          await closed;
          expect(socket.readyState).toBe(3);
        },
      ),
    );
  });
});
