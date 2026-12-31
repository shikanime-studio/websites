import { existsSync, readdirSync, readFileSync } from "node:fs";
import path from "node:path";
import process from "node:process";
import * as Schema from "effect/Schema";

/** Vite is always run in the folder of the site. */
const packages = path.resolve(process.cwd(), "../../packages");

const Manifest = Schema.fromJsonString(
  Schema.Struct({
    name: Schema.String,
    exports: Schema.optional(
      Schema.Record(
        Schema.String,
        Schema.Union([Schema.String, Schema.Struct({ types: Schema.String })]),
      ),
    ),
  }),
);

const readManifest = Schema.decodeUnknownSync(Manifest);

/** What can be imported from a package. */
export interface Entry {
  /** As it is written after `from`. */
  specifier: string;
  /** The file behind it, or several with a `*`. */
  file: string;
}

/** What only tests import. */
const forTests = /-fixture$|\/testings\//;

/** Everything that can be imported from a package, as its manifest has it. */
export function entriesOf(library: string): Entry[] {
  const folder = path.join(packages, library);
  const manifest = readManifest(
    readFileSync(path.join(folder, "package.json"), "utf8"),
  );
  return Object.entries(manifest.exports ?? {})
    .filter(([name]) => !forTests.test(name))
    .map(([name, target]) => ({
      specifier: path.posix.join(manifest.name, name),
      file: path.join(
        folder,
        typeof target === "string" ? target : target.types,
      ),
    }));
}

/** The names of all packages: their folders. */
export const libraries: readonly string[] = readdirSync(packages, {
  withFileTypes: true,
})
  .filter((entry) => entry.isDirectory())
  .map(({ name }) => name)
  // The folder of a package that is gone can still hold its `node_modules`.
  .filter((name) => existsSync(path.join(packages, name, "package.json")));
