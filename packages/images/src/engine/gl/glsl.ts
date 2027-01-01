import type { TgpuBindGroupLayout } from "typegpu";
import type { Patched } from "./buffers";
import type { Declared, Notes, Stage } from "./noting";
import { dualGlOptions } from "@typegpu/gl";
import tgpu, { common, d } from "typegpu";
import { patchStorage, patchUniform, wordsOf } from "./buffers";
import { Mark, noteDeclared, textureIn } from "./noting";

/** Shaders for WebGL, and what they have to be given to run. */

type Writer = ReturnType<typeof tgpu.initFromDevice>;
export type Descriptor = Parameters<Writer["createRenderPipeline"]>[0];

/** An entry of a group. */
export interface Entry {
  readonly layout: TgpuBindGroupLayout;
  readonly key: string;
}

/** What a shader reads from an entry. */
export interface Bound extends Entry {
  readonly kind: "uniform" | "storage" | "texture";
  /** The uniform of it, in GLSL. */
  readonly name: string;
  /** Of a texture: the sampler that reads it, if one does. */
  readonly sampler?: Entry | undefined;
}

export interface Glsl {
  readonly vertex: string;
  readonly fragment: string;
  readonly bounds: readonly Bound[];
}

const Header = `#version 300 es
precision highp float;
precision highp int;
precision highp sampler2D;
precision highp sampler2DArray;
precision highp usampler2D;
#define pack2x16float packHalf2x16
#define unpack2x16float unpackHalf2x16
`;

/** The one of TypeGPU is written in WGSL. */
const triangle = tgpu.vertexFn({
  in: { vertex: d.builtin.vertexIndex },
  out: { pos: d.builtin.position, uv: d.vec2f },
})(({ vertex }) => {
  "use gpu";
  const across = d.f32((vertex << 1) & 2);
  const down = d.f32(vertex & 2);
  return {
    pos: d.vec4f(across * 2 - 1, 1 - down * 2, 0, 1),
    uv: d.vec2f(across, down),
  };
});

/** Declares a texture or a buffer, and has the shader read it. */
function patch(code: string, one: Declared, notes: Notes): Patched {
  if (one.kind === "uniform") return patchUniform(code, one, notes.typeNames);
  if (one.kind === "storage") return patchStorage(code, one, notes.typeNames);
  const isTexture = one.kind === "texture";
  return {
    ...{ code, types: [], start: [] },
    declarations: isTexture
      ? [`uniform ${textureIn(one.type)} ${one.name};`]
      : [],
  };
}

/** What a shader does before its own work, and after it. */
function withStart(code: string, start: readonly string[], stage: Stage) {
  // The first row of a texture is the lowest in WebGL, and the highest in
  // WebGPU. What is drawn upside down has its rows where WebGPU has them.
  const end = stage === "vertex" ? "gl_Position.y = -gl_Position.y;" : "";
  return `${code.replace("void main()", "void shade()")}
void main() {
  ${start.join("\n  ")}
  shade();
  ${end}
}
`;
}

function complete(written: string, notes: Notes, stage: Stage): string {
  let code = written;
  const [types, start]: [Set<string>, string[]] = [new Set(), []];
  for (const one of notes.declared) {
    const patched = patch(code, one, notes);
    patched.types.forEach((type) => types.add(type));
    start.push(...patched.start);
    code = patched.code.replace(
      new RegExp(`^// bound ${one.name} .*$`, "m"),
      patched.declarations.join("\n"),
    );
  }
  return `${Header}${[...types].join("\n")}\n${withStart(code, start, stage)}`;
}

/** What is bound to each thing that a shader reads. */
function boundsIn(
  written: string,
  layouts: readonly TgpuBindGroupLayout[],
  { declared, samplers }: Notes,
): Bound[] {
  const entries = new Map(
    Array.from(written.matchAll(Mark), ([, name = "", group, binding]) => {
      const layout = layouts[Number(group)];
      const key = layout && Object.keys(layout.entries)[Number(binding)];
      if (!key) throw new Error(`${name} is in no group`);
      return [name, { layout, key }];
    }),
  );
  return declared.flatMap(({ kind, name }) => {
    const entry = entries.get(name);
    if (kind === "sampler" || !entry) return [];
    const sampler = entries.get(samplers.get(name) ?? "");
    const uniform = kind === "texture" ? name : wordsOf(name);
    return [{ ...entry, kind, name: uniform, sampler }];
  });
}

/** TypeGPU writes shaders for a root, but asks nothing of its device. */
// eslint-disable-next-line ts/consistent-type-assertions
const noDevice = {} as GPUDevice;

/** The shaders of a pipeline. */
export function glslOf(descriptor: Descriptor): Glsl {
  const isPlain = descriptor.vertex === common.fullScreenTriangle;
  const pipeline = tgpu
    .initFromDevice({ device: noDevice })
    .createRenderPipeline(
      isPlain ? { ...descriptor, vertex: triangle } : descriptor,
    );
  const options = dualGlOptions();
  // The second goes by what the first one hands over.
  const stages = (["vertex", "fragment"] as const).map((stage) => {
    const { unstable_shaderGenerator: generator } = options[stage];
    const notes = noteDeclared(generator, stage);
    const { code, usedBindGroupLayouts } = tgpu.resolveWithContext([pipeline], {
      unstable_shaderGenerator: generator,
    });
    return {
      code: complete(code, notes, stage),
      bounds: boundsIn(code, usedBindGroupLayouts, notes),
    };
  });
  const [vertex, fragment] = stages;
  return {
    vertex: vertex!.code,
    fragment: fragment!.code,
    bounds: stages.flatMap(({ bounds }) => bounds),
  };
}
