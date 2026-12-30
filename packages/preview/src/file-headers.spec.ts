import * as fc from "fast-check";
import { describe, expect, it } from "vitest";
import { downloadHeaders, previewHeaders } from "./file-headers";

// Any UTF-16, halves of characters included.
const filename = fc
  .array(fc.nat({ max: 0xffff }), { minLength: 1, maxLength: 40 })
  .map((units) => String.fromCharCode(...units));

describe("downloadHeaders", () => {
  it("can be sent for any name, and says that name", async () => {
    await fc.assert(
      fc.property(filename, (name) => {
        const headers = new Headers(downloadHeaders(name));
        const disposition = headers.get("content-disposition")!;
        const [, encoded] = disposition.split("; filename*=UTF-8''");
        expect(decodeURIComponent(encoded!)).toBe(
          name.replace(/\p{Surrogate}/gu, "\uFFFD"),
        );
        expect(headers.get("x-robots-tag")).toMatch(/noindex/);
        // One quoted name, that cannot end early.
        expect(disposition.split('"')).toHaveLength(3);
        expect(disposition.startsWith("attachment; ")).toBe(true);
      }),
    );
  });
});

describe("previewHeaders", () => {
  it("never lets a file run as a page of this site", async () => {
    const extension = fc.constantFrom(
      ...[
        "html",
        "svg",
        "xml",
        "js",
        "txt",
        "png",
        "mp4",
        "zip",
        "raf",
        "arw",
        "",
      ],
    );
    await fc.assert(
      fc.property(filename, extension, (name, end) => {
        const headers = new Headers(previewHeaders(`${name}.${end}`));
        expect(headers.get("x-content-type-options")).toBe("nosniff");
        expect(headers.get("x-robots-tag")).toMatch(/noindex/);
        expect(headers.get("content-type")).not.toMatch(/html|javascript/);
        const isSaved = headers.get("content-disposition") !== "inline";
        const policy = headers.get("content-security-policy") ?? "";
        expect(isSaved || policy.endsWith("; sandbox")).toBe(true);
      }),
    );
  });

  it("sends a PDF for the reader in the browser", () => {
    expect(previewHeaders("a.pdf")).toMatchObject({
      "content-type": "application/pdf",
      "content-disposition": "inline",
    });
  });
});
