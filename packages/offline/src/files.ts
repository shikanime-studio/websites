/** A file of a build, by its path from the top of it. */
export interface BuiltFile {
  readonly path: string;
  readonly size: number;
}

const needed = /\.(?:css|html|js|mjs|svg|wasm|webmanifest|woff2)$/;
const picture = /\.(?:avif|jpe?g|png|webp)$/;
/** A larger one is kept when it is first seen. */
const largestPicture = 200_000;
const folderPage = /(^|\/)index\.html$/;
/** Pages for when there is none, and what only other machines read. */
const unneeded = /(?:^|\/)(?:404\.html|sw\.js|\..*)$|^\.|\/\./;

/**
 * The address of a file that a browser needs without a connection, or nothing.
 * A page has the address of its folder: asked by its file, the server leads
 * there, and a browser refuses a page that was led elsewhere.
 */
export function addressOf({ path, size }: BuiltFile): string | undefined {
  if (unneeded.test(path)) return undefined;
  if (!needed.test(path) && !(picture.test(path) && size <= largestPicture)) {
    return undefined;
  }
  return `/${path.replace(folderPage, "$1")}`;
}
