import { describe, expect, it } from "vitest";
import * as images from "./index";

describe("public API", () => {
  it("exposes the codecs and the engine", () => {
    expect(images).toMatchObject({
      analyze: expect.any(Function),
      readSensor: expect.any(Function),
      createRenderEngine: expect.any(Function),
      builtinPlugins: expect.any(Array),
    });
  });
});
