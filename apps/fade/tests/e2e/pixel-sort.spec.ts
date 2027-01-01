import type { Graph, Overlay } from "@shikanime-studio/images";
import { Buffer } from "node:buffer";
import { expect, test } from "@playwright/test";
import { fixture } from "../testings/folder";

/** The effect that computes, for which a browser needs WebGPU. */

const overlay = (
  modules: Overlay["modules"],
  mask: Overlay["mask"] = { kind: "all" },
): Overlay => ({ modules, mask, opacity: 1 });
const top = {
  kind: "linear",
  ...{ angle: 0, position: 0.5, softness: 0.1, inverted: false },
} as const;
const sorted = { pixelSort: { length: 1, low: 0, high: 1, vertical: 1 } };

test("pixels are sorted, after what the steps below did", async ({ page }) => {
  await page.goto("/");
  await page.waitForLoadState("networkidle");
  const encoded = Buffer.from(fixture("_DSC0455.JPG").bytes).toString("base64");
  const stacks: Graph[] = [
    [],
    [overlay(sorted)],
    [overlay({ color: { saturation: -1 } }), overlay(sorted, top)],
  ];
  const drawn = await page.evaluate(
    async ({ encoded, stacks }) => {
      const path = "/tests/testings/harness.ts";
      const { draw }: typeof import("../testings/harness") = await import(
        /* @vite-ignore */ path
      );
      const bytes = Uint8Array.from(atob(encoded), (c) => c.charCodeAt(0));
      return draw(new File([bytes], "photo"), "image/jpeg", stacks);
    },
    { encoded, stacks },
  );
  const [plain, columns, mixed] = drawn!.frames;
  const pixel = ({ width, data }: typeof plain & {}, x: number, y: number) =>
    data.slice((y * width + x) * 4, (y * width + x) * 4 + 3);
  const mean = ({ data }: typeof plain & {}) =>
    data.reduce((sum, value) => sum + value, 0) / data.length;

  // Sorting moves pixels without changing them, darkest first.
  expect(mean(columns!)).toBeCloseTo(mean(plain!), 1);
  const green = [5, 60, 115].map((y) => pixel(columns!, 40, y)[1]!);
  expect(green).toEqual([...green].sort((a, b) => a - b));

  // An effect works on what the overlays below it made.
  const [r, g, b] = pixel(mixed!, 40, 10);
  expect(Math.max(r!, g!, b!) - Math.min(r!, g!, b!)).toBeLessThan(3);
});
