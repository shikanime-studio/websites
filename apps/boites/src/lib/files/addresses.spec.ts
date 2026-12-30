import * as fc from "fast-check";
import { expect, it } from "vitest";
import { fileAddress, folderAddress, previewOf, wayOf } from "./addresses";

const id = fc.uuid();

it("finds the way back from the address of any folder", async () => {
  await fc.assert(
    fc.asyncProperty(fc.array(id), async (way) => {
      const address = folderAddress(way);
      expect(wayOf(address.replace(/^\/folders/, ""))).toEqual(way);
    }),
  );
});

it("asks for a file by the id that Boites gave it", async () => {
  await fc.assert(
    fc.asyncProperty(
      fc.string({ minLength: 1 }),
      fc.option(id, { nil: undefined }),
      async (here, there) => {
        const address = fileAddress({
          id: here,
          ...(there !== undefined && { there }),
        });
        const { pathname } = new URL(address, "https://boites.test");
        // Nothing in an id leads to another address.
        expect(pathname.split("/")).toHaveLength(4);
        expect(decodeURIComponent(address.slice("/api/files/".length))).toBe(
          there ?? here,
        );
      },
    ),
  );
});

it("shows other contents under another address, and this device's own first", async () => {
  await fc.assert(
    fc.asyncProperty(
      fc.uniqueArray(id, { minLength: 3, maxLength: 3 }),
      async ([file = "", before = "", after = ""]) => {
        const of = (revision: string) => ({
          ...({ kind: "file", id: file, name: "a.txt", size: 1 } as const),
          ...{ modifiedAt: 0, revision },
        });
        expect(previewOf(of(before)).source).not.toBe(
          previewOf(of(after)).source,
        );
        const held = new File(["a"], "a.txt");
        expect(previewOf(of(after), held).source).toBe(held);
      },
    ),
  );
});
