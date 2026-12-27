import { Effect } from "effect";
import { describe, expect, it } from "vitest";
import { RafDataView } from "./raf/raf";
import { createRawImageDataView } from "./raw";

describe("createRawImageDataView", () => {
  it.each([
    ["image/x-fujifilm-raf", true],
    ["image/jpeg", false],
    [undefined, false],
  ])("opens %s: %s", async (mimeType, isRaw) => {
    const view = await Effect.runPromise(
      createRawImageDataView({ mimeType, file: new Blob([new Uint8Array(4)]) }),
    );
    expect(view instanceof RafDataView).toBe(isRaw);
  });
});
