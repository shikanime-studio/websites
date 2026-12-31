import type * as t from "@babel/types";
import { transpileBabelFn } from "tinyest-for-wgsl";
import { calculate, isDecided, isMissing } from "./operators";
import {
  construct,
  Globals,
  isClosed,
  isFunction,
  Made,
  nameOf,
  objectOf,
  readFrom,
} from "./reach";
import { attempt, refuse, Refused, unsupported } from "./refused";
import { Scope } from "./scope";

/**
 * Follows the code of an effect step by step, without ever handing its text to
 * JavaScript. So the code does only what is written here. It has no way to a
 * page, an address or a file, since nothing here has one.
 */

/** Far more than it takes to describe an effect, and over in about a second. */
const MostSteps = 5_000_000;

/** The version of what `unplugin-typegpu` writes down about a function. */
const MetadataVersion = 2;
const GpuDirective = "use gpu";

type AnyFunction =
  | t.ArrowFunctionExpression
  | t.FunctionExpression
  | t.FunctionDeclaration
  | t.ObjectMethod;

/** Why a statement ends more than itself. */
type Exit =
  | { readonly type: "return"; readonly value: unknown }
  | { readonly type: "break" | "continue" };

/** What becomes of a name that a pattern has a value for. */
type Give = (name: string, value: unknown) => void;

interface Setup {
  /** What each name can be imported from. */
  readonly modules: ReadonlyMap<string, Readonly<Record<string, unknown>>>;
}

const isForGpu = ({ body }: AnyFunction): boolean =>
  body.type === "BlockStatement" &&
  body.directives.some(({ value }) => value.value === GpuDirective);

/** The first name in the tree of a shader that leads out of a value. */
function closedNameIn(tree: unknown): string | undefined {
  if (typeof tree === "string") return isClosed(tree) ? tree : undefined;
  if (typeof tree !== "object" || tree === null) return undefined;
  const inside = Array.isArray(tree) ? tree : Object.entries(tree).flat();
  for (const part of inside) {
    const name = closedNameIn(part);
    if (name !== undefined) return name;
  }
  return undefined;
}

/** TypeGPU looks here for what its plugin writes down about functions. */
function writeDown(func: object, metadata: object): void {
  const known: unknown = Reflect.get(globalThis, "__TYPEGPU_META__");
  const all = known instanceof WeakMap ? known : new WeakMap();
  all.set(func, metadata);
  Reflect.set(globalThis, "__TYPEGPU_META__", all);
}

const isIterable = (value: unknown): value is Iterable<unknown> =>
  !isMissing(value) &&
  isFunction(Reflect.get(objectOf(value), Symbol.iterator));

function listOf(value: unknown): readonly unknown[] {
  if (isIterable(value)) return [...value];
  throw new TypeError("This is not a list");
}

/** The names that a pattern gives a value to. */
function namesIn(pattern: t.Node | null): readonly string[] {
  switch (pattern?.type) {
    case "Identifier":
      return [pattern.name];
    case "AssignmentPattern":
      return namesIn(pattern.left);
    case "RestElement":
      return namesIn(pattern.argument);
    case "ArrayPattern":
      return pattern.elements.flatMap(namesIn);
    case "ObjectPattern":
      return pattern.properties.flatMap((property) =>
        namesIn(property.type === "RestElement" ? property : property.value),
      );
    default:
      return [];
  }
}

/** What a statement declares, also when it exports that. */
function declaredIn(node: t.Statement): t.Statement {
  const isExport =
    node.type === "ExportNamedDeclaration" ||
    node.type === "ExportDefaultDeclaration";
  const declaration = isExport ? node.declaration : undefined;
  return declaration?.type === "FunctionDeclaration" ||
    declaration?.type === "VariableDeclaration"
    ? declaration
    : node;
}

/** The names that a file starts with. */
function globalScope(): Scope {
  const scope = new Scope();
  for (const [name, value] of Globals) {
    scope.declare(name, true);
    scope.start(name, value);
  }
  return scope;
}

/** A chain with `?.` in it has ended. */
const Ended = Symbol("ended");

class Interpreter {
  readonly #modules: Setup["modules"];
  readonly #forGpu: WeakSet<object>;
  readonly #made = new Made();
  #steps = 0;

  constructor({ modules }: Setup, forGpu: WeakSet<object>) {
    this.#modules = modules;
    this.#forGpu = forGpu;
  }

  /** What a file exports as its default. */
  run(program: t.Program): unknown {
    const scope = new Scope(globalScope());
    for (const node of program.body) {
      if (node.type === "ImportDeclaration") this.#import(node, scope);
    }
    this.#hoist(program.body.map(declaredIn), scope);
    let exported: () => unknown = () => undefined;
    for (const node of program.body) {
      switch (node.type) {
        case "ImportDeclaration":
          break;
        case "ExportAllDeclaration":
          throw this.#notHere(node, node.source.value);
        case "ExportDefaultDeclaration":
          exported = this.#exportDefault(node, scope);
          break;
        case "ExportNamedDeclaration":
          exported = this.#exportNamed(node, scope) ?? exported;
          break;
        default:
          this.#execute(node, scope);
      }
    }
    return exported();
  }

  #exportDefault(
    { declaration }: t.ExportDefaultDeclaration,
    scope: Scope,
  ): () => unknown {
    if (
      declaration.type === "ClassDeclaration" ||
      declaration.type === "TSDeclareFunction"
    ) {
      throw unsupported(declaration);
    }
    const value =
      declaration.type === "FunctionDeclaration"
        ? this.#function(declaration, scope)
        : this.#value(declaration, scope);
    return () => value;
  }

  /** Reads the default, if that is among the names. */
  #exportNamed(
    node: t.ExportNamedDeclaration,
    scope: Scope,
  ): (() => unknown) | undefined {
    if (node.source) throw this.#notHere(node, node.source.value);
    if (node.declaration) this.#execute(node.declaration, scope);
    let exported: (() => unknown) | undefined;
    for (const one of node.specifiers) {
      if (one.type !== "ExportSpecifier") throw unsupported(one);
      const { local, exported: as } = one;
      const name = as.type === "Identifier" ? as.name : as.value;
      if (name === "default") exported = () => scope.read(local.name);
    }
    return exported;
  }

  #notHere(node: t.Node, name: string): Refused {
    return refuse(
      node,
      `An effect can only import "fade", and not "${name}"`,
      "import",
    );
  }

  #import(node: t.ImportDeclaration, scope: Scope): void {
    const module = this.#modules.get(node.source.value);
    if (module === undefined) throw this.#notHere(node, node.source.value);
    for (const one of node.specifiers) {
      const { name } = one.local;
      scope.declare(name, true);
      if (one.type === "ImportNamespaceSpecifier") {
        scope.start(name, module);
        continue;
      }
      const wanted =
        one.type === "ImportDefaultSpecifier"
          ? "default"
          : one.imported.type === "Identifier"
            ? one.imported.name
            : one.imported.value;
      if (!Object.hasOwn(module, wanted)) {
        throw refuse(one, `"${node.source.value}" has no ${wanted}`, "import");
      }
      scope.start(name, module[wanted]);
    }
  }

  /** Names are there from the start of their block, and functions work. */
  #hoist(body: readonly t.Node[], scope: Scope): void {
    for (const node of body) {
      if (node.type === "VariableDeclaration") {
        for (const { id } of node.declarations) {
          for (const name of namesIn(id)) {
            scope.declare(name, node.kind === "const");
            if (node.kind === "var") scope.start(name, undefined);
          }
        }
      }
    }
    for (const node of body) {
      if (node.type === "FunctionDeclaration" && node.id) {
        scope.start(node.id.name, this.#function(node, scope));
      }
    }
  }

  #step(node: t.Node): void {
    this.#steps += 1;
    if (this.#steps > MostSteps) {
      throw refuse(node, "It did not end in time", "slow");
    }
  }

  #block(body: readonly t.Statement[], around: Scope): Exit | undefined {
    const scope = new Scope(around);
    this.#hoist(body, scope);
    for (const node of body) {
      const exit = this.#execute(node, scope);
      if (exit) return exit;
    }
    return undefined;
  }

  #execute(node: t.Statement, scope: Scope): Exit | undefined {
    this.#step(node);
    switch (node.type) {
      case "ExpressionStatement":
        this.#value(node.expression, scope);
        return undefined;
      case "VariableDeclaration":
        return this.#declare(node, scope);
      case "FunctionDeclaration":
      case "EmptyStatement":
        return undefined;
      case "BlockStatement":
        return this.#block(node.body, scope);
      case "ReturnStatement":
        return {
          type: "return",
          value: node.argument ? this.#value(node.argument, scope) : undefined,
        };
      case "IfStatement":
        return this.#if(node, scope);
      case "ForStatement":
        return this.#for(node, scope);
      case "ForOfStatement":
      case "ForInStatement":
        return this.#forEach(node, scope);
      case "WhileStatement":
        return this.#while(node, scope);
      case "DoWhileStatement":
        return this.#doWhile(node, scope);
      case "BreakStatement":
        if (node.label) throw unsupported(node.label);
        return { type: "break" };
      case "ContinueStatement":
        if (node.label) throw unsupported(node.label);
        return { type: "continue" };
      case "SwitchStatement":
        return this.#switch(node, scope);
      case "ThrowStatement":
        throw this.#value(node.argument, scope);
      case "TryStatement":
        return this.#try(node, scope);
      default:
        throw unsupported(node);
    }
  }

  #declare(node: t.VariableDeclaration, scope: Scope): undefined {
    for (const { id, init } of node.declarations) {
      const called = id.type === "Identifier" ? id.name : "";
      const value = init ? this.#value(init, scope, called) : undefined;
      this.#bind(id, value, scope, (name, one) => scope.start(name, one));
    }
  }

  #if(node: t.IfStatement, scope: Scope): Exit | undefined {
    if (this.#value(node.test, scope)) {
      return this.#execute(node.consequent, scope);
    }
    return node.alternate ? this.#execute(node.alternate, scope) : undefined;
  }

  #while(node: t.WhileStatement, scope: Scope): Exit | undefined {
    while (this.#value(node.test, scope)) {
      const exit = this.#execute(node.body, scope);
      if (exit?.type === "return") return exit;
      if (exit?.type === "break") break;
    }
    return undefined;
  }

  #doWhile(node: t.DoWhileStatement, scope: Scope): Exit | undefined {
    do {
      const exit = this.#execute(node.body, scope);
      if (exit?.type === "return") return exit;
      if (exit?.type === "break") break;
    } while (this.#value(node.test, scope));
    return undefined;
  }

  #for(node: t.ForStatement, around: Scope): Exit | undefined {
    let scope = new Scope(around);
    if (node.init?.type === "VariableDeclaration") {
      this.#hoist([node.init], scope);
      this.#execute(node.init, scope);
    } else if (node.init) {
      this.#value(node.init, scope);
    }
    while (!node.test || this.#value(node.test, scope)) {
      const exit = this.#execute(node.body, scope);
      if (exit?.type === "return") return exit;
      if (exit?.type === "break") break;
      scope = scope.next();
      if (node.update) this.#value(node.update, scope);
      this.#step(node);
    }
    return undefined;
  }

  #forEach(
    node: t.ForOfStatement | t.ForInStatement,
    around: Scope,
  ): Exit | undefined {
    if (node.type === "ForOfStatement" && node.await) throw unsupported(node);
    const all = this.#value(node.right, around);
    const list =
      node.type === "ForOfStatement"
        ? listOf(all)
        : Object.keys(isMissing(all) ? {} : all);
    for (const value of list) {
      const scope = new Scope(around);
      const { left } = node;
      if (left.type === "VariableDeclaration") {
        this.#hoist([left], scope);
        const id = left.declarations[0]!.id;
        this.#bind(id, value, scope, (name, one) => scope.start(name, one));
      } else {
        this.#assign(left, value, scope);
      }
      const exit = this.#execute(node.body, scope);
      if (exit?.type === "return") return exit;
      if (exit?.type === "break") break;
    }
    return undefined;
  }

  #switch(node: t.SwitchStatement, around: Scope): Exit | undefined {
    const value = this.#value(node.discriminant, around);
    const scope = new Scope(around);
    this.#hoist(
      node.cases.flatMap(({ consequent }) => consequent),
      scope,
    );
    const found = node.cases.findIndex(
      ({ test }) => test && this.#value(test, scope) === value,
    );
    const start =
      found === -1 ? node.cases.findIndex(({ test }) => !test) : found;
    if (start === -1) return undefined;
    for (const one of node.cases.slice(start).flatMap((of) => of.consequent)) {
      const exit = this.#execute(one, scope);
      if (exit) return exit.type === "break" ? undefined : exit;
    }
    return undefined;
  }

  #try(node: t.TryStatement, around: Scope): Exit | undefined {
    let exit: Exit | undefined;
    try {
      exit = this.#execute(node.block, around);
    } catch (error) {
      if (error instanceof Refused || !node.handler) throw error;
      const { param, body } = node.handler;
      const scope = new Scope(around);
      if (param) {
        for (const name of namesIn(param)) scope.declare(name, false);
        this.#bind(param, error, scope, (name, one) => scope.start(name, one));
      }
      exit = this.#execute(body, scope);
    } finally {
      const last = node.finalizer && this.#execute(node.finalizer, around);
      // eslint-disable-next-line no-unsafe-finally -- As JavaScript does.
      if (last) return last;
    }
    return exit;
  }

  /** Gives the names in a pattern what is in the value. */
  #bind(pattern: t.Node, value: unknown, scope: Scope, give: Give): void {
    this.#step(pattern);
    switch (pattern.type) {
      case "Identifier":
        give(pattern.name, value);
        return;
      case "AssignmentPattern":
        this.#bind(
          pattern.left,
          value === undefined ? this.#value(pattern.right, scope) : value,
          scope,
          give,
        );
        return;
      case "ArrayPattern":
        return this.#bindList(pattern, value, scope, give);
      case "ObjectPattern":
        return this.#bindObject(pattern, value, scope, give);
      case "MemberExpression":
        this.#made.write(
          this.#value(pattern.object, scope),
          this.#memberOf(pattern, scope),
          value,
        );
        return;
      default:
        throw unsupported(pattern);
    }
  }

  #bindList(
    pattern: t.ArrayPattern,
    value: unknown,
    scope: Scope,
    give: Give,
  ): void {
    const list = listOf(value);
    for (const [index, element] of pattern.elements.entries()) {
      if (element?.type === "RestElement") {
        this.#bind(element.argument, list.slice(index), scope, give);
      } else if (element) {
        this.#bind(element, list[index], scope, give);
      }
    }
  }

  #bindObject(
    pattern: t.ObjectPattern,
    value: unknown,
    scope: Scope,
    give: Give,
  ): void {
    const taken = new Set<string>();
    for (const property of pattern.properties) {
      if (property.type === "RestElement") {
        const rest = this.#made.add(
          Object.fromEntries(
            Object.entries(isMissing(value) ? {} : value).filter(
              ([name]) => !taken.has(name),
            ),
          ),
        );
        this.#bind(property.argument, rest, scope, give);
      } else {
        const name = this.#keyOf(property, scope);
        taken.add(name);
        this.#bind(property.value, readFrom(value, name), scope, give);
      }
    }
  }

  #assign(target: t.Node, value: unknown, scope: Scope): void {
    this.#bind(target, value, scope, (name, one) => scope.write(name, one));
  }

  #keyOf(node: t.ObjectProperty | t.ObjectMethod, scope: Scope): string {
    const { key, computed } = node;
    if (!computed && key.type === "Identifier") return nameOf(key.name);
    if (key.type === "PrivateName") throw unsupported(key);
    return nameOf(this.#value(key, scope));
  }

  #memberOf(
    node: t.MemberExpression | t.OptionalMemberExpression,
    scope: Scope,
  ): unknown {
    const { property, computed } = node;
    if (property.type === "PrivateName") throw unsupported(property);
    return !computed && property.type === "Identifier"
      ? property.name
      : this.#value(property, scope);
  }

  /** A function that JavaScript can call, of code that it never sees. */
  #function(node: AnyFunction, around: Scope, called = ""): unknown {
    if (node.async || node.generator) throw unsupported(node);
    const name = ("id" in node && node.id?.name) || called;
    const func = (...args: readonly unknown[]): unknown => {
      this.#step(node);
      const scope = new Scope(around);
      if (node.type === "FunctionExpression" && node.id) {
        scope.start(node.id.name, func);
      }
      for (const param of node.params) {
        for (const one of namesIn(param)) scope.declare(one, false);
      }
      const start = (one: string, value: unknown) => scope.start(one, value);
      for (const [index, param] of node.params.entries()) {
        if (param.type === "RestElement") {
          this.#bind(param.argument, args.slice(index), scope, start);
        } else {
          this.#bind(param, args[index], scope, start);
        }
      }
      if (node.body.type !== "BlockStatement") {
        return this.#value(node.body, scope);
      }
      const exit = this.#block(node.body.body, scope);
      return exit?.type === "return" ? exit.value : undefined;
    };
    if (isForGpu(node)) this.#describe(func, node, around, name);
    return func;
  }

  /** Says what TypeGPU needs to know to turn a function into a shader. */
  #describe(func: object, node: AnyFunction, scope: Scope, name: string) {
    const { params, body, externalNames } = attempt("shader", () =>
      transpileBabelFn(node),
    );
    const closed = closedNameIn([params, body]);
    if (closed !== undefined) {
      throw refuse(node, `A plugin can't use the name ${closed}`, "shader");
    }
    const externals = Object.fromEntries(
      Array.from(externalNames, ([key, chain]) => [
        key,
        () =>
          attempt("shader", () => {
            const [first = "", ...rest] = chain.split(".");
            return rest.reduce(readFrom, scope.read(first));
          }),
      ]),
    );
    writeDown(func, {
      v: MetadataVersion,
      name: name === "" ? undefined : name,
      ast: { params, body },
      externals,
    });
    this.#forGpu.add(func);
  }

  #value(node: t.Node, scope: Scope, called = ""): unknown {
    const value = this.#chain(node, scope, called);
    return value === Ended ? undefined : value;
  }

  /** The value of an expression, or `Ended` within a chain that is over. */
  #chain(node: t.Node, scope: Scope, called = ""): unknown {
    this.#step(node);
    switch (node.type) {
      case "NumericLiteral":
      case "StringLiteral":
      case "BooleanLiteral":
        return node.value;
      case "NullLiteral":
        return null;
      case "Identifier":
        if (scope.has(node.name)) return scope.read(node.name);
        throw refuse(node, `${node.name} is not there for an effect`);
      case "TemplateLiteral":
        return this.#template(node, scope);
      case "ArrayExpression":
        return this.#list(node.elements, scope);
      case "ObjectExpression":
        return this.#object(node, scope);
      case "ArrowFunctionExpression":
      case "FunctionExpression":
        return this.#function(node, scope, called);
      case "MemberExpression":
      case "OptionalMemberExpression":
        return this.#member(node, scope);
      case "CallExpression":
      case "OptionalCallExpression":
        return this.#call(node, scope);
      case "NewExpression":
        return this.#new(node, scope);
      case "UnaryExpression":
        return this.#unary(node, scope);
      case "UpdateExpression":
        return this.#update(node, scope);
      case "BinaryExpression":
        return this.#binary(node, scope);
      case "LogicalExpression":
        return this.#logical(node, scope);
      case "ConditionalExpression":
        return this.#choice(node, scope, called);
      case "AssignmentExpression":
        return this.#assignment(node, scope);
      case "SequenceExpression":
        return this.#list(node.expressions, scope).at(-1);
      case "ParenthesizedExpression":
        return this.#value(node.expression, scope, called);
      default:
        throw unsupported(node);
    }
  }

  #template(node: t.TemplateLiteral, scope: Scope): string {
    return node.quasis
      .map(({ value }, index) => {
        const after = node.expressions[index];
        const text = value.cooked ?? value.raw;
        return after ? text + String(this.#value(after, scope)) : text;
      })
      .join("");
  }

  #member(
    node: t.MemberExpression | t.OptionalMemberExpression,
    scope: Scope,
  ): unknown {
    const object = this.#chain(node.object, scope);
    if (object === Ended) return Ended;
    if (node.optional && isMissing(object)) return Ended;
    return readFrom(object, this.#memberOf(node, scope));
  }

  #update(node: t.UpdateExpression, scope: Scope): unknown {
    const { argument, operator, prefix } = node;
    const before = Number(this.#value(argument, scope));
    const after = operator === "++" ? before + 1 : before - 1;
    this.#assign(argument, after, scope);
    return prefix ? after : before;
  }

  #new(node: t.NewExpression, scope: Scope): unknown {
    const made = this.#value(node.callee, scope);
    return construct(made, this.#list(node.arguments, scope));
  }

  #binary(node: t.BinaryExpression, scope: Scope): unknown {
    const left = this.#value(node.left, scope);
    const right = this.#value(node.right, scope);
    return calculate(node, node.operator, left, right);
  }

  #choice(
    node: t.ConditionalExpression,
    scope: Scope,
    called: string,
  ): unknown {
    const chosen = this.#value(node.test, scope)
      ? node.consequent
      : node.alternate;
    return this.#value(chosen, scope, called);
  }

  #logical(node: t.LogicalExpression, scope: Scope): unknown {
    const left = this.#value(node.left, scope);
    return isDecided(node.operator, left)
      ? left
      : this.#value(node.right, scope);
  }

  #list(
    elements: readonly (t.Node | null)[],
    scope: Scope,
  ): readonly unknown[] {
    return elements.flatMap((element) => {
      if (element === null) return [undefined];
      return element.type === "SpreadElement"
        ? listOf(this.#value(element.argument, scope))
        : [this.#value(element, scope)];
    });
  }

  #object(node: t.ObjectExpression, scope: Scope): object {
    const made = this.#made.add<Record<string, unknown>>({});
    for (const property of node.properties) {
      switch (property.type) {
        case "SpreadElement": {
          const value = this.#value(property.argument, scope);
          if (isMissing(value)) break;
          for (const [name, one] of Object.entries(value)) {
            made[nameOf(name)] = one;
          }
          break;
        }
        case "ObjectMethod": {
          if (property.kind !== "method") throw unsupported(property);
          const name = this.#keyOf(property, scope);
          made[name] = this.#function(property, scope, name);
          break;
        }
        case "ObjectProperty": {
          const name = this.#keyOf(property, scope);
          made[name] = this.#value(property.value, scope, name);
        }
      }
    }
    return made;
  }

  #call(
    node: t.CallExpression | t.OptionalCallExpression,
    scope: Scope,
  ): unknown {
    const { callee } = node;
    let holder: unknown;
    let func: unknown;
    if (
      callee.type === "MemberExpression" ||
      callee.type === "OptionalMemberExpression"
    ) {
      holder = this.#chain(callee.object, scope);
      if (holder === Ended) return Ended;
      if (callee.optional && isMissing(holder)) return Ended;
      func = readFrom(holder, this.#memberOf(callee, scope));
    } else {
      func = this.#chain(callee, scope);
      if (func === Ended) return Ended;
    }
    if (node.optional && isMissing(func)) return Ended;
    if (!isFunction(func)) throw refuse(node, "This is not a function");
    return Reflect.apply(func, holder, this.#list(node.arguments, scope));
  }

  #unary(node: t.UnaryExpression, scope: Scope): unknown {
    const { argument, operator } = node;
    if (operator === "delete") {
      if (argument.type !== "MemberExpression") throw unsupported(node);
      const target = this.#value(argument.object, scope);
      return this.#made.remove(target, this.#memberOf(argument, scope));
    }
    if (
      operator === "typeof" &&
      argument.type === "Identifier" &&
      !scope.has(argument.name)
    ) {
      return "undefined";
    }
    const value = this.#value(argument, scope);
    switch (operator) {
      case "-":
        return -Number(value);
      case "+":
        return Number(value);
      case "~":
        return ~Number(value);
      case "!":
        return !value;
      case "typeof":
        return typeof value;
      case "void":
        return undefined;
      default:
        throw unsupported(node);
    }
  }

  #assignment(node: t.AssignmentExpression, scope: Scope): unknown {
    const { left, operator, right } = node;
    const called = left.type === "Identifier" ? left.name : "";
    if (operator === "=") {
      const value = this.#value(right, scope, called);
      this.#assign(left, value, scope);
      return value;
    }
    const before = this.#value(left, scope);
    const short = operator.slice(0, -1);
    if (short === "&&" || short === "||" || short === "??") {
      if (isDecided(short, before)) return before;
      const value = this.#value(right, scope, called);
      this.#assign(left, value, scope);
      return value;
    }
    const value = calculate(node, short, before, this.#value(right, scope));
    this.#assign(left, value, scope);
    return value;
  }
}

/** What an effect exports, and which of its functions are for the GPU. */
export function interpret(
  program: t.Program,
  setup: Setup,
): { readonly exported: unknown; readonly forGpu: WeakSet<object> } {
  const forGpu = new WeakSet<object>();
  return { exported: new Interpreter(setup, forGpu).run(program), forGpu };
}
