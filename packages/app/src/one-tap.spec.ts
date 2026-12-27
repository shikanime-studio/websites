import * as fc from "fast-check";
import { describe, expect, it } from "vitest";
import { oneTapPage, readOneTapMessage, writeOneTapMessage } from "./one-tap";

describe("what the prompt tells the app", () => {
  it("arrives as it was sent, when there is room for it", async () => {
    await fc.assert(
      fc.property(fc.integer({ min: 0, max: 480 }), (height) => {
        expect(readOneTapMessage(writeOneTapMessage({ height }))).toEqual({
          height,
        });
      }),
    );
    expect(readOneTapMessage(writeOneTapMessage({ isSignedIn: true }))).toEqual(
      { isSignedIn: true },
    );
  });

  it("never takes more room than a prompt needs", async () => {
    await fc.assert(
      fc.property(fc.double(), (height) => {
        const message = readOneTapMessage(writeOneTapMessage({ height }));
        const room =
          message && "height" in message ? message.height : Number.NaN;
        expect(room).toBeGreaterThanOrEqual(0);
        expect(room).toBeLessThanOrEqual(480);
      }),
    );
  });

  it("is nothing when something else sent it", async () => {
    await fc.assert(
      fc.property(fc.anything(), (data) => {
        expect(readOneTapMessage(data)).toBeNull();
        expect(
          readOneTapMessage({ studioOneTap: { isSignedIn: data } }),
        ).toEqual(data === true ? { isSignedIn: true } : null);
      }),
    );
  });
});

it("names the app in the address of the prompt", () => {
  const url = new URL(oneTapPage("https://accounts.shikanime.studio", "fade"));
  expect(url.pathname).toBe("/one-tap");
  expect(url.searchParams.get("app")).toBe("fade");
});
