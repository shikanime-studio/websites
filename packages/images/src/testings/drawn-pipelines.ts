import type { TgpuRoot } from "typegpu";
import type { Descriptor } from "../engine/gl/glsl";
import { createStages } from "../engine/painting";
import { builtinPlugins } from "../engine/plugins";
import { usualPictures } from "../usual";

/** Stands in for anything of a GPU: all that is asked of it gives it again. */
const anything: object = new Proxy(() => undefined, {
  apply: () => anything,
  get: (_, key) =>
    typeof key === "symbol" || key === "then" ? undefined : anything,
});

/** Every pipeline that draws in the engine, by who asked for it. */
export function drawnPipelines(): ReadonlyArray<readonly [string, Descriptor]> {
  const found: Array<readonly [string, Descriptor]> = [];
  let owner = "stages";
  const parts = {
    createRenderPipeline(descriptor: Descriptor) {
      found.push([`${owner} ${found.length}`, descriptor]);
      return anything;
    },
  };
  const root = new Proxy(parts, {
    get: (own, key) => Reflect.get(own, key) ?? (() => anything),
  }) as unknown as TgpuRoot;
  const stages = createStages(root, builtinPlugins, usualPictures);
  stages.patch();
  stages.blend();
  for (const plugin of builtinPlugins) {
    if (plugin.kind !== "pass" || plugin.computes) continue;
    owner = plugin.id;
    plugin.create(root);
  }
  return found;
}
