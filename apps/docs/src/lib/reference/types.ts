import ts from "typescript";

/** What is read here is code, never run: nothing is written or checked. */
const options: ts.CompilerOptions = {
  exactOptionalPropertyTypes: true,
  jsx: ts.JsxEmit.ReactJSX,
  module: ts.ModuleKind.ESNext,
  moduleResolution: ts.ModuleResolutionKind.Bundler,
  noEmit: true,
  skipLibCheck: true,
  strict: true,
  target: ts.ScriptTarget.ES2022,
  types: [],
};

const code = /\.tsx?$/;

export const isCode = (file: string): boolean =>
  code.test(file) && !file.includes("*");

/** Reads files of TypeScript, and all that they import. */
export const readProgram = (files: readonly string[]): ts.Program =>
  ts.createProgram(files.filter(isCode), options);

const original = (checker: ts.TypeChecker, symbol: ts.Symbol): ts.Symbol =>
  symbol.flags & ts.SymbolFlags.Alias
    ? checker.getAliasedSymbol(symbol)
    : symbol;

const summaryOf = (checker: ts.TypeChecker, symbol: ts.Symbol): string =>
  ts.displayPartsToString(symbol.getDocumentationComment(checker));

/** What a file gives to who imports it. */
export function exportsOf(program: ts.Program, file: string): ts.Symbol[] {
  const checker = program.getTypeChecker();
  const source = program.getSourceFile(file);
  const module = source && checker.getSymbolAtLocation(source);
  return module ? checker.getExportsOfModule(module) : [];
}

export type Kind =
  | "class"
  | "component"
  | "function"
  | "hook"
  | "type"
  | "value";

const hook = /^use[A-Z]/;
const capital = /^[A-Z]/;
const component = /\.tsx$/;

function kindOf(checker: ts.TypeChecker, symbol: ts.Symbol): Kind {
  const { flags, valueDeclaration } = symbol;
  if (!valueDeclaration) return "type";
  if (flags & ts.SymbolFlags.Class) return "class";
  const { fileName } = valueDeclaration.getSourceFile();
  const isFunction =
    checker
      .getTypeOfSymbolAtLocation(symbol, valueDeclaration)
      .getCallSignatures().length > 0;
  if (!isFunction) return "value";
  if (hook.test(symbol.name)) return "hook";
  return capital.test(symbol.name) && component.test(fileName)
    ? "component"
    : "function";
}

/** One thing that can be imported. */
export interface Described {
  /** As it is written where it is used: `OpenList.make` if it is in a module. */
  name: string;
  kind: Kind;
  /** What the comment above it says. */
  summary: string;
}

/** What can be imported from one of the entries of a package. */
export interface DescribedEntry {
  /** As it is written after `from`. */
  specifier: string;
  exports: readonly Described[];
}

/** With what is in the modules that a file exports under a name of their own. */
const flattened = (checker: ts.TypeChecker, exported: ts.Symbol) => {
  const symbol = original(checker, exported);
  return symbol.flags & ts.SymbolFlags.ValueModule
    ? checker.getExportsOfModule(symbol).map((member) => ({
        name: `${exported.name}.${member.name}`,
        symbol: original(checker, member),
      }))
    : [{ name: exported.name, symbol }];
};

/** Describes what a file exports, in the order of the alphabet. */
export function describeExports(
  program: ts.Program,
  file: string,
): Described[] {
  const checker = program.getTypeChecker();
  return exportsOf(program, file)
    .flatMap((exported) => flattened(checker, exported))
    .map(({ name, symbol }) => ({
      name,
      kind: kindOf(checker, symbol),
      summary: summaryOf(checker, symbol),
    }))
    .toSorted((a, b) => a.name.localeCompare(b.name, "en"));
}

/** One option of a component. */
export interface Prop {
  name: string;
  type: string;
  isRequired: boolean;
  /** What it is when it is left out, as the code has it. */
  start: string | undefined;
  summary: string;
}

const isMissing = (type: ts.Type): boolean =>
  (type.flags & ts.TypeFlags.Undefined) !== 0;

const membersOf = (type: ts.Type): ts.Type[] =>
  type.isUnion() ? type.types : [type];

/** The choices of a type that is one of a few texts or numbers. */
function choicesOf(type: ts.Type): string | undefined {
  const members = membersOf(type).filter((member) => !isMissing(member));
  return members.length > 0 &&
    members.every(
      (member) => member.isStringLiteral() || member.isNumberLiteral(),
    )
    ? members.map((member) => JSON.stringify(member.value)).join(" | ")
    : undefined;
}

const comments = /\/\*.*?\*\//gs;
const blanks = /\s+/g;
/** Where a union with one member on each line begins. */
const firstBar = /^\| /;

function typeOf(checker: ts.TypeChecker, prop: ts.Symbol): string {
  const [declaration] = prop.declarations ?? [];
  if (!declaration) return "";
  const type = checker.getTypeOfSymbolAtLocation(prop, declaration);
  const written =
    ts.isPropertySignature(declaration) && declaration.type
      ? declaration.type.getText()
      : checker.typeToString(type);
  return (choicesOf(type) ?? written)
    .replaceAll(comments, "")
    .replaceAll(blanks, " ")
    .replace(firstBar, "");
}

/** What the options are that a function takes apart, when they are left out. */
function startsOf(parameter: ts.ParameterDeclaration): Map<string, string> {
  if (!ts.isObjectBindingPattern(parameter.name)) return new Map();
  return new Map(
    parameter.name.elements.flatMap(({ name, propertyName, initializer }) =>
      initializer
        ? [[(propertyName ?? name).getText(), initializer.getText()] as const]
        : [],
    ),
  );
}

/** Names that a component takes out of its options, to do something with. */
const takenBy = (parameter: ts.ParameterDeclaration): Set<string> =>
  new Set(
    ts.isObjectBindingPattern(parameter.name)
      ? parameter.name.elements
          .filter(({ dotDotDotToken }) => !dotDotDotToken)
          .map(({ name, propertyName }) => (propertyName ?? name).getText())
      : [],
  );

const isOfLibrary = (prop: ts.Symbol): boolean =>
  (prop.declarations ?? []).every((declaration) =>
    declaration.getSourceFile().fileName.includes("/node_modules/"),
  );

/**
 * The options of a component, in the order of the code. Those that it only hands
 * on to a component of a library are left out, as that library describes them.
 */
export function describeProps(
  program: ts.Program,
  files: readonly string[],
  name: string,
): Prop[] {
  const checker = program.getTypeChecker();
  const exported = files
    .flatMap((file) => exportsOf(program, file))
    .find((symbol) => symbol.name === name);
  if (!exported) throw new Error(`Nothing exports a component ${name}`);
  const symbol = original(checker, exported);
  const [signature] = checker.getTypeOfSymbol(symbol).getCallSignatures();
  const parameter = signature?.parameters[0]?.valueDeclaration;
  if (!parameter || !ts.isParameter(parameter)) return [];
  const starts = startsOf(parameter);
  const taken = takenBy(parameter);
  // An option that not every member of a union has can be left out.
  const members = membersOf(checker.getTypeAtLocation(parameter));
  const props = new Map(
    members
      .flatMap((member) => member.getProperties())
      .filter((prop) => taken.has(prop.name) || !isOfLibrary(prop))
      .map((prop) => [prop.name, prop]),
  );
  return Array.from(props.values(), (prop) => ({
    name: prop.name,
    type: typeOf(checker, prop),
    isRequired: members.every((member) => {
      const own = member.getProperty(prop.name);
      return own && !(own.flags & ts.SymbolFlags.Optional);
    }),
    start: starts.get(prop.name),
    summary: summaryOf(checker, prop),
  }));
}
