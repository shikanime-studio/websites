import { existsSync, readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";

const fileOf = (path: string) =>
  fileURLToPath(new URL(`../../${path}`, import.meta.url));

const redirects = readFileSync(fileOf("public/_redirects"), "utf8")
  .trim()
  .split("\n")
  .map((line) => {
    const [from = "", to = "", status = ""] = line.split(" ");
    return { from, to, status };
  });

/** What the build writes, next to the pages. */
const written = ["/sitemap-index.xml"];

const guide = /^https:\/\/([a-z]+)\.shikanime\.studio\/guide(?:\/([a-z-]+))?$/;

/** A page for who uses an app, which the app shows itself. */
function isInGuide(address: string): boolean {
  const [, app, page = "index"] = guide.exec(address) ?? [];
  return Boolean(app) && existsSync(fileOf(`../${app}/guide/${page}.md`));
}

function isPage(address: string): boolean {
  const path = address.replace(/#.*$/, "").replace(/\/$/, "");
  return (
    path === "" ||
    written.includes(path) ||
    isInGuide(address) ||
    existsSync(fileOf(`docs${path}.md`)) ||
    existsSync(fileOf(`docs${path}/index.md`))
  );
}

describe("redirects", () => {
  it("leads every old address to a page", () => {
    for (const { from, to, status } of redirects) {
      expect(isPage(to), `${from} leads to ${to}`).toBe(true);
      expect(status, from).toBe("301");
    }
  });

  it("never hides a page behind a redirect", () => {
    for (const { from } of redirects) expect(isPage(from), from).toBe(false);
  });

  it("knows each old address with and without its last slash", () => {
    const sources = redirects.map(({ from }) => from);

    for (const from of sources) {
      const other = from.endsWith("/") ? from.slice(0, -1) : `${from}/`;

      expect(sources).toContain(other);
    }
  });

  it("names each old address once", () => {
    const sources = redirects.map(({ from }) => from);

    expect(new Set(sources).size).toBe(sources.length);
  });
});
