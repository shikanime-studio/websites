import * as fc from "fast-check";
import { describe, expect, it } from "vitest";
import { fileAddress, folderAddress, levelsOf, previewOf } from "./addresses";

const id = fc.uuid();
const address = fc.webPath({ size: "small" }).map((path) => `/drive${path}`);
const file = fc.record({
  id,
  name: fc.string({ minLength: 1 }),
  size: fc.nat(),
  revision: fc.stringMatching(/^[a-f0-9]{1,16}$/),
  kind: fc.constant("file" as const),
  modifiedAt: fc.nat(),
});

describe("folderAddress", () => {
  it("has the way to the folder behind the address of the drive", async () => {
    await fc.assert(
      fc.property(address, fc.array(id), (top, way) => {
        const found = folderAddress(top, way);
        expect(found.startsWith(top)).toBe(true);
        expect(found.slice(top.length).split("/").slice(1)).toEqual(way);
      }),
    );
  });
});

describe("previewOf", () => {
  it("asks for the file, and again once its contents change", async () => {
    await fc.assert(
      fc.property(address, file, fc.string(), (top, entry, other) => {
        const preview = previewOf(top, entry);
        expect(preview.downloadUrl).toBe(fileAddress(top, entry));
        expect(preview.source).toEqual(
          expect.stringContaining(`${fileAddress(top, entry)}?preview`),
        );
        const changed = previewOf(top, { ...entry, revision: other });
        expect(changed.source === preview.source).toBe(
          other === entry.revision,
        );
      }),
    );
  });
});

describe("levelsOf", () => {
  const own = { href: "/drive", label: "Yours" };
  const folder = fc.record({ id, name: fc.string({ minLength: 1 }) });

  it("starts at one's own files, and each folder is in the one before", async () => {
    await fc.assert(
      fc.property(
        address,
        fc.option(fc.string({ minLength: 1 })),
        fc.array(folder),
        (top, title, path) => {
          const levels = levelsOf(own, { address: top, title }, path);
          expect(levels[0]).toBe(own);
          const folders = levels.slice(title === null ? 1 : 2);
          expect(folders.map(({ label }) => label)).toEqual(
            path.map(({ name }) => name),
          );
          folders.reduce((above, { href }, index) => {
            expect(href).toBe(`${above}/${path[index]?.id}`);
            return href;
          }, top);
        },
      ),
    );
  });
});
