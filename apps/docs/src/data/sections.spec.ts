import { readdirSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { readingOrder } from "@shikanime-studio/guide/order";
import { describe, expect, it } from "vitest";
import { pathOf } from "../lib/addresses";
import { sections } from "./sections";

const paths = readdirSync(
  fileURLToPath(new URL("../../docs", import.meta.url)),
  { recursive: true, encoding: "utf8" },
)
  .filter((file) => file.endsWith(".md"))
  .map((file) => pathOf(file.replaceAll("\\", "/").replace(/\.md$/, "")));

describe("sections", () => {
  it("lead to every page of the docs", () => {
    const pages = paths.map((path) => ({ path, label: path, position: 1 }));
    const reached = sections.flatMap(({ path }) =>
      readingOrder(pages, path).map((page) => page.path),
    );
    expect(reached.toSorted()).toEqual(paths.toSorted());
  });
});
