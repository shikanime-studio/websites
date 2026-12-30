import { hiddenFile } from "@shikanime-studio/design/search/page-tags";
import { kindOf, mediaTypeOf } from "@shikanime-studio/preview/media-type";

const Unknown = "application/octet-stream";

/** Characters that `encodeURIComponent` leaves, but a header may not have. */
const Reserved = /['()*]/g;
/** Half of a character, which no encoding can hold. */
const Broken = /\p{Surrogate}/gu;
const NotPlain = /[^\x20-\x7E]|["\\%]/g;

/** Offer the file under its own name, whatever language it is in. */
function attachment(filename: string): string {
  const name = filename.replace(Broken, "\uFFFD");
  const encoded = encodeURIComponent(name).replace(
    Reserved,
    (char) => `%${char.charCodeAt(0).toString(16).toUpperCase()}`,
  );
  const plain = name.replace(NotPlain, "_");
  return `attachment; filename="${plain}"; filename*=UTF-8''${encoded}`;
}

/**
 * For a file, or a zip of them, that is saved to disk. Its link is the key to
 * it, so no search engine may hand it out.
 */
export const downloadHeaders = (filename: string): Record<string, string> => ({
  ...hiddenFile,
  "content-type": mediaTypeOf(filename) ?? Unknown,
  "content-disposition": attachment(filename),
  "x-content-type-options": "nosniff",
});

/**
 * For a file shown on the page. Someone else made it, and it comes from the
 * address of this site, so it must not run as a part of it: a web page is sent
 * as plain text, and anything opened by itself is kept from running scripts.
 */
export function previewHeaders(filename: string): Record<string, string> {
  const type = mediaTypeOf(filename);
  const kind = kindOf(type);
  if (kind === "other") return downloadHeaders(filename);
  return {
    ...hiddenFile,
    "content-type":
      kind === "text" ? "text/plain; charset=utf-8" : (type ?? Unknown),
    "content-disposition": "inline",
    "x-content-type-options": "nosniff",
    // The reader for PDF files that browsers have does not start in a sandbox.
    ...(kind === "pdf"
      ? {}
      : {
          "content-security-policy":
            "default-src 'none'; style-src 'unsafe-inline'; sandbox",
        }),
  };
}
