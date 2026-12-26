import { existsSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";

const docsRoot = join(import.meta.dirname, "docs");

const redirects = readFileSync(
  join(import.meta.dirname, "static/_redirects"),
  "utf8",
)
  .trim()
  .split("\n")
  .map((line) => line.split(" "));

function isPage(address: string): boolean {
  const path = address.split("#")[0].replace(/\/$/, "");

  return (
    path === "" ||
    existsSync(join(docsRoot, `${path}.md`)) ||
    existsSync(join(docsRoot, path, "index.md"))
  );
}

describe("redirects", () => {
  it("leads every old address to a page", () => {
    for (const [from, to, status] of redirects) {
      expect(isPage(to), `${from} leads to ${to}`).toBe(true);
      expect(status, from).toBe("301");
    }
  });

  it("never hides a page behind a redirect", () => {
    for (const [from] of redirects) expect(isPage(from), from).toBe(false);
  });

  it("knows each old address with and without its last slash", () => {
    const sources = redirects.map(([from]) => from);

    for (const from of sources) {
      const other = from.endsWith("/") ? from.slice(0, -1) : `${from}/`;

      expect(sources).toContain(other);
    }
  });

  it("names each old address once", () => {
    const sources = redirects.map(([from]) => from);

    expect(new Set(sources).size).toBe(sources.length);
  });
});
