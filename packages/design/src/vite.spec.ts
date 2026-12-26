import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { productLayers } from "./vite";

describe("productLayers", () => {
  it("puts StyleX's rules where styles.css orders them", () => {
    const css = readFileSync(new URL("styles.css", import.meta.url), "utf8");
    const order = /@layer ([^;{]+);/.exec(css)?.[1]?.split(/,\s*/);
    expect(order).toEqual([...productLayers.before, productLayers.prefix]);
  });
});
