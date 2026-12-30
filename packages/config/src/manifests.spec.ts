import { existsSync, readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { sharingPicture } from "@shikanime-studio/design/search/sharing-picture";
import { Schema } from "effect";
import * as fc from "fast-check";
import { describe, expect, it } from "vitest";
import { icons, pngSize, WebManifest } from "./manifests";

const apps = fileURLToPath(new URL("../../../apps", import.meta.url));

/** A service has none, and nobody installs it. */
const pages = ["src/routes", "astro.config.mjs"];
const names = readdirSync(apps).filter((name) =>
  pages.some((path) => existsSync(join(apps, name, path))),
);

describe("every app on a home screen", () => {
  it.each(names)("%s says what it is", (name) => {
    const text = readFileSync(
      join(apps, name, "public/site.webmanifest"),
      "utf8",
    );
    const manifest = Schema.decodeUnknownSync(
      Schema.fromJsonString(WebManifest),
    )(text);
    expect(manifest.icons).toEqual(icons);
  });

  it.each(names)("%s has icons of the size they claim", (name) => {
    const sizes = [...icons.map(({ src }) => src), "/apple-touch-icon.png"].map(
      (src) => pngSize(readFileSync(join(apps, name, "public", src))),
    );
    expect(sizes).toEqual([...icons.map(({ sizes }) => sizes), "180x180"]);
  });

  it.each(names)("%s has the picture of its shared links", (name) => {
    const { path, width, height } = sharingPicture;
    expect(pngSize(readFileSync(join(apps, name, "public", path)))).toBe(
      `${String(width)}x${String(height)}`,
    );
  });
});

it("reads the size of any PNG", async () => {
  const side = fc.integer({ min: 1, max: 2 ** 31 - 1 });
  await fc.assert(
    fc.property(side, side, fc.nat(64), (width, height, before) => {
      // The file may lie anywhere in a larger buffer.
      const buffer = new ArrayBuffer(before + 24);
      const view = new DataView(buffer, before);
      view.setUint32(16, width);
      view.setUint32(20, height);
      expect(pngSize(new Uint8Array(buffer, before))).toBe(
        `${String(width)}x${String(height)}`,
      );
    }),
  );
});
