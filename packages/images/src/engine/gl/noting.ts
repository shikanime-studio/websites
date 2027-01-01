import type { dualGlOptions } from "@typegpu/gl";
import type {
  ResolutionCtx,
  VariableDefinitionOptions,
} from "typegpu/~internal";
import type * as types from "typegpu/data";
import { d } from "typegpu";
import { snip } from "typegpu/~internal";

/**
 * TypeGPU writes shaders in GLSL with `@typegpu/gl`, which has no groups of
 * bindings yet. This has its generator leave out what those hold, and notes what
 * that is, for `glsl.ts` to declare.
 */

export type Generator = ReturnType<
  typeof dualGlOptions
>["vertex"]["unstable_shaderGenerator"];
type Snippets = Parameters<Generator["emitCall"]>[2];
export type Stage = "vertex" | "fragment";

/** Something that a shader reads, and a group holds. */
export interface Declared {
  readonly kind: "uniform" | "storage" | "texture" | "sampler";
  /** In GLSL. Names are shared between stages, so each stage has its own. */
  readonly name: string;
  readonly type: types.BaseData;
}

/**
 * Where something would be declared, and where it is: which group of those that
 * the shader uses, and which entry of it. TypeGPU fills in the number of the
 * group once it has written all.
 */
export const Mark = /^\/\/ bound (\w+) (\d+) (\d+)$/gm;
const markOf = (name: string, group: string, binding: number) =>
  `// bound ${name} ${group} ${binding}`;

export interface Notes {
  readonly declared: readonly Declared[];
  /** The sampler that each texture is read with. */
  readonly samplers: ReadonlyMap<string, string>;
  readonly typeNames: ReadonlyMap<types.BaseData, string>;
}

export const elementOf = (type: types.BaseData): types.BaseData =>
  d.isWgslArray(type) ? type.elementType : type;

/** A type and all that it is made of. */
export function typesIn(type: types.BaseData): types.BaseData[] {
  if (d.isWgslArray(type)) return typesIn(type.elementType);
  if (!d.isWgslStruct(type)) return [type];
  return [type, ...Object.values(type.propTypes).flatMap(typesIn)];
}

export const textureIn = (type: types.BaseData): string => {
  if (type.type === "texture_2d_array") return "sampler2DArray";
  const isWhole = "sampleType" in type && Object.is(type.sampleType, d.u32);
  return isWhole ? "usampler2D" : "sampler2D";
};

/** Calls that read a texture, in GLSL. */
function textureCall(
  name: string,
  args: readonly string[],
  samplers: Map<string, string>,
): string | null {
  const [texture, second, third, fourth, fifth] = args;
  if (!texture || !second || !third) return null;
  if (name === "textureLoad") {
    return `texelFetch(${texture}, ivec2(${second}), int(${third}))`;
  }
  if (name !== "textureSample" && name !== "textureSampleLevel") return null;
  samplers.set(texture, second);
  if (name === "textureSample") return `texture(${texture}, ${third})`;
  return fifth
    ? `textureLod(${texture}, vec3(${third}, float(${fourth})), float(${fifth}))`
    : `textureLod(${texture}, ${third}, float(${fourth}))`;
}

const KindOfScope: Readonly<Record<string, "uniform" | "storage">> = {
  uniform: "uniform",
  readonly: "storage",
};

/** A whole number that a function gives. */
const WholeNumber = /\breturn (-?\d+);/g;

/** GLSL makes no fraction of a whole number by itself. */
function withFractions(generator: Generator) {
  const define = generator.functionDefinition.bind(generator);
  generator.functionDefinition = (options) => {
    const written = define(options);
    const isFraction = options.determineReturnType() === d.f32;
    return isFraction ? written.replace(WholeNumber, "return $1.0;") : written;
  };
}

/** Notes what is declared while the shader of a stage is written. */
export function noteDeclared(generator: Generator, stage: Stage): Notes {
  const declared: Declared[] = [];
  const samplers = new Map<string, string>();
  const typeNames = new Map<types.BaseData, string>();
  const own = {
    start: generator.initGenerator.bind(generator),
    declare: generator.declareGlobalVar.bind(generator),
    call: generator.emitCall.bind(generator),
  };
  let ctx: ResolutionCtx | undefined;
  const writing = () => {
    if (!ctx) throw new Error("No shader is being written");
    return ctx;
  };

  const note = (options: VariableDefinitionOptions, kind: Declared["kind"]) => {
    const { id, dataType: type, group = "", binding = 0 } = options;
    const name = `${stage}_${id}`;
    declared.push({ kind, name, type });
    writing().addDeclaration(markOf(name, group, binding));
    return snip(name, type, options.scope);
  };

  generator.initGenerator = (started) => {
    ctx = started;
    own.start(started);
  };
  generator.declareGlobalVar = (options) => {
    const { dataType: type, scope } = options;
    if (scope === "handle") {
      return note(options, type.type === "sampler" ? "sampler" : "texture");
    }
    const kind = KindOfScope[scope];
    if (!kind) return own.declare(options);
    for (const inner of typesIn(type)) {
      typeNames.set(inner, `${writing().resolve(inner).value}`);
    }
    return note(options, kind);
  };
  generator.emitCall = (name, templates, args: Snippets) => {
    const isOfTexture = name.startsWith("texture");
    const texts = isOfTexture
      ? args.map((arg) => `${writing().resolveSnippet(arg).value}`)
      : [];
    return (
      textureCall(name, texts, samplers) ?? own.call(name, templates, args)
    );
  };
  withFractions(generator);
  return { declared, samplers, typeNames };
}
