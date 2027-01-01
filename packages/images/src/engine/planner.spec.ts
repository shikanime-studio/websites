import * as fc from "fast-check";
import { describe, expect, it } from "vitest";
import { GraphicsKindSchema } from "./graphics-kind";
import { createChooser } from "./planner";
import { builtinPlugins } from "./plugins";

const ids = builtinPlugins.map(({ id }) => id);

describe("createChooser", () => {
  it("leaves out what has to compute where shaders only draw", async () => {
    await fc.assert(
      fc.property(
        fc.constantFrom(...GraphicsKindSchema.literals),
        fc.option(fc.subarray(ids), { nil: undefined }),
        (kind, plugins) => {
          const modules = Object.fromEntries(ids.map((id) => [id, {}]));
          const step = { modules, mask: { kind: "all" }, opacity: 1 } as const;
          const chosen = createChooser(builtinPlugins, kind)([step], {
            plugins,
          });
          const wanted = new Set(plugins ?? ids);
          if (kind === "webgl") wanted.delete("pixelSort");
          expect(new Set(chosen.plugins.map(({ id }) => id))).toEqual(wanted);
        },
      ),
    );
  });
});
