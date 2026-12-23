import { describe, expect, it } from "vitest";
import { RafDataView } from "./raf";
import { createRawImageDataView } from "./raw";

describe("createRawImageDataView", () => {
  it.each([
    ["image/x-fujifilm-raf", true],
    ["image/jpeg", false],
    [undefined, false],
  ])("opens %s: %s", async (mimeType, isRaw) => {
    const view = await createRawImageDataView({
      mimeType,
      getFile: async () => new File([new Uint8Array(4)], "photo"),
    });
    expect(view instanceof RafDataView).toBe(isRaw);
  });
});
