import type { AddedEffect } from "@shikanime-studio/images";
import { fileURLToPath } from "node:url";
import { Effect } from "effect";
import { describe, expect, it } from "vitest";
import { compile } from "./sealed/compile";
import { effectIn } from "./sealed/server";

const sources = Object.entries(
  import.meta.glob<string>(["../own/*.ts", "!../own/*.spec.ts"], {
    ...{ eager: true, import: "default", query: "?raw" },
  }),
);
const Made = "../../images/src/engine/made/";
const madeOf = (path: string) => {
  const name = path.replace("../own/", Made).replace(/ts$/, "json");
  return fileURLToPath(new URL(name, import.meta.url));
};

/** As the formatter of the repository leaves it: short lists on one line. */
const textOf = (effect: AddedEffect) =>
  `${JSON.stringify(effect, null, 2)}\n`.replaceAll(
    /\[\n\s+([^[\]{}\n]+(?:\n[^[\]{}\n]+)*)\n\s+\]/g,
    (_, items: string) => `[${items.replaceAll(/\n\s+/g, " ")}]`,
  );

/**
 * Fade draws with what came of them, which is kept in `packages/images` so that
 * nobody has to wait for it. `pnpm --filter effects test -u` writes it again.
 */
describe("the effects that Fade comes with", () => {
  it.each(sources)("%s is made into what Fade has", async (path, source) => {
    const effect = Effect.runSync(effectIn(compile(source)));
    await expect(textOf(effect)).toMatchFileSnapshot(madeOf(path));
  });
});
