import { DrawFailed, NoGpu, OutOfGpuMemory } from "@shikanime-studio/images";
import * as fc from "fast-check";
import { describe, expect, it } from "vitest";
import { reasonOf } from "./draw-reason";

describe("reasonOf", () => {
  it("repeats what the engine said, when it said something", async () => {
    await fc.assert(
      fc.property(fc.string(), (message) => {
        const reason = reasonOf(new DrawFailed({ message }));
        expect(reason).toContain(message.trim());
      }),
    );
  });

  it("always is the end of a sentence, whatever was thrown", async () => {
    const errors = fc.oneof(
      fc.anything(),
      fc.constantFrom(new NoGpu(), new OutOfGpuMemory()),
    );
    await fc.assert(
      fc.property(errors, (error) => {
        expect(reasonOf(error)).toMatch(/^(this|the) .+\.$/s);
      }),
    );
  });

  it("tells a browser without WebGPU from a photo that is too large", () => {
    expect(reasonOf(new NoGpu())).toContain("WebGPU");
    expect(reasonOf(new OutOfGpuMemory())).toContain("memory");
  });
});
