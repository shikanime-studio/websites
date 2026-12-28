import { languages } from "@shikanime-studio/design/i18n";
import { DrawFailed, NoGpu, OutOfGpuMemory } from "@shikanime-studio/images";
import * as fc from "fast-check";
import { describe, expect, it } from "vitest";
import { catalogs, useWords } from "../../i18n/messages";
import { hookIn } from "../../i18n/testing";
import { whyPlain } from "./draw-reason";

const says = languages.map(({ code }) => hookIn(code, useWords));

describe("whyPlain", () => {
  it("repeats what the engine said, in every language", async () => {
    await fc.assert(
      fc.property(fc.string(), (message) => {
        const why = whyPlain(new DrawFailed({ message }));
        for (const t of says) expect(t(...why)).toContain(message.trim());
      }),
    );
  });

  it("always has words, whatever was thrown", async () => {
    const errors = fc.oneof(
      fc.anything(),
      fc.constantFrom(new NoGpu(), new OutOfGpuMemory()),
    );
    await fc.assert(
      fc.property(errors, (error) => {
        const [key] = whyPlain(error);
        for (const words of Object.values(catalogs)) {
          expect(words[key]).toMatch(/[.。]$/);
        }
      }),
    );
  });

  it("tells what is missing: WebGPU, a card for it, or memory", () => {
    expect(whyPlain(new NoGpu())).toEqual(["noEdits.gpu"]);
    expect(whyPlain(new NoGpu({ isRefused: true }))).toEqual([
      "noEdits.refused",
    ]);
    expect(whyPlain(new OutOfGpuMemory())).toEqual(["noEdits.memory"]);
  });
});
