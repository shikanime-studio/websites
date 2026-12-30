/**
 * What a file is. This is the one place that says so, for the pages that show
 * files and the servers that send them.
 */

const Types: Readonly<Record<string, string>> = {
  ...{ png: "image/png", jpg: "image/jpeg", jpeg: "image/jpeg" },
  ...{ gif: "image/gif", webp: "image/webp", avif: "image/avif" },
  ...{ bmp: "image/bmp", ico: "image/x-icon", svg: "image/svg+xml" },
  ...{ heic: "image/heic", tif: "image/tiff", tiff: "image/tiff" },
  ...{ raf: "image/x-fujifilm-raf", arw: "image/x-sony-arw" },
  ...{ mp4: "video/mp4", m4v: "video/mp4", webm: "video/webm" },
  ...{ mov: "video/quicktime", mp3: "audio/mpeg", m4a: "audio/mp4" },
  ...{ wav: "audio/wav", ogg: "audio/ogg", flac: "audio/flac" },
  ...{ pdf: "application/pdf", txt: "text/plain", md: "text/markdown" },
  ...{ csv: "text/csv", html: "text/html", css: "text/css" },
  ...{ js: "text/javascript", json: "application/json" },
  ...{ xml: "application/xml", xmp: "application/xml" },
  ...{ zip: "application/zip", rar: "application/vnd.rar" },
  ...{ "7z": "application/x-7z-compressed", tar: "application/x-tar" },
  gz: "application/gzip",
};

/** Said of files that nothing is known about. */
const Unknown = "application/octet-stream";

/** The part after the last dot, in lower case. */
function extensionOf(name: string): string {
  const dot = name.lastIndexOf(".");
  return dot > 0 ? name.slice(dot + 1).toLowerCase() : "";
}

/** The type that is known already, or else the one its name stands for. */
export function mediaTypeOf(
  name: string,
  known?: string | undefined,
): string | undefined {
  if (known && known !== Unknown) return known;
  const extension = extensionOf(name);
  return Object.hasOwn(Types, extension) ? Types[extension] : undefined;
}

/** Photos from the sensor that have a JPEG in them which can be found. */
const RawTypes: ReadonlySet<string> = new Set([
  "image/x-fujifilm-raf",
  "image/x-sony-arw",
]);

/** How a file can be shown. */
export type PreviewKind =
  | "image"
  /** A photo from the sensor, shown by the JPEG inside it. */
  | "raw"
  | "video"
  | "audio"
  | "pdf"
  | "text"
  /** It cannot be shown. */
  | "other";

const Text =
  /^(?:text\/.+|application\/(?:.+\+)?(?:json|xml|yaml|toml|javascript))$/;

/** The type itself: `text/plain; charset=utf-8` is `text/plain`. */
export const essenceOf = (type: string | undefined): string =>
  (type ?? "").toLowerCase().split(";", 1).join("").trim();

export function kindOf(type: string | undefined): PreviewKind {
  const essence = essenceOf(type);
  if (RawTypes.has(essence)) return "raw";
  if (essence === "application/pdf") return "pdf";
  if (Text.test(essence)) return "text";
  const [family] = essence.split("/", 1);
  return family === "image" || family === "video" || family === "audio"
    ? family
    : "other";
}
