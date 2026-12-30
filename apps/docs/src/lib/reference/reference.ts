import type { Described, Prop } from "./types";
import { entriesOf, libraries } from "./packages";
import { describeExports, describeProps, isCode, readProgram } from "./types";

const entries = new Map(libraries.map((name) => [name, entriesOf(name)]));

let read: ReturnType<typeof readProgram> | undefined;

/** The code of all packages, read once: it takes a few seconds. */
const program = () =>
  (read ??= readProgram([...entries.values()].flat().map(({ file }) => file)));

export interface DescribedEntry {
  specifier: string;
  exports: Described[];
}

/** What can be imported from a package, and what each thing is. */
export const referenceOf = (library: string): DescribedEntry[] =>
  (entries.get(library) ?? []).map(({ specifier, file }) => ({
    specifier,
    exports: isCode(file) ? describeExports(program(), file) : [],
  }));

/** The options of a component of the design system, or of `packages/foundation`. */
export const propsOf = (name: string): Prop[] =>
  describeProps(
    program(),
    ["design", "foundation", "preview"].flatMap((library) =>
      (entries.get(library) ?? []).map(({ file }) => file),
    ),
    name,
  );
