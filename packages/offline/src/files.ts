/** A file of a build, by its path from the top of it. */
export interface BuiltFile {
  readonly path: string;
  readonly size: number;
}

export interface Needs {
  /** In bytes. A larger picture is kept when it is first seen. */
  readonly largestPicture: number;
}

const needed = /\.(?:css|html|js|mjs|svg|wasm|webmanifest|woff2)$/;
const picture = /\.(?:avif|jpe?g|png|webp)$/;
/**
 * A slice of a typeface with thousands of characters, as Fontsource numbers
 * them. A page needs a few of the hundred, which are kept when first seen.
 */
const slice = /-\d{1,3}-\d{3}-(?:normal|italic)-/;
const folderPage = /(^|\/)index\.html$/;
/**
 * The worker itself, at the top, pages for when there is none, and what only
 * other machines read.
 */
const unneeded = /^(?:sw\.js|share\.png)$|(?:^|\/)(?:404\.html$|\.)/;

/**
 * The address of a file that a browser needs without a connection, or nothing.
 * A page has the address of its folder: asked by its file, the server leads
 * there, and a browser refuses a page that was led elsewhere.
 */
export function addressOf(
  { path, size }: BuiltFile,
  { largestPicture }: Needs,
): string | undefined {
  if (unneeded.test(path)) return undefined;
  if (path.endsWith(".woff2") && slice.test(path)) return undefined;
  if (!needed.test(path) && !(picture.test(path) && size <= largestPicture)) {
    return undefined;
  }
  return `/${path.replace(folderPage, "$1")}`;
}
