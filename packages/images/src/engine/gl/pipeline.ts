import type { TgpuBindGroupLayout } from "typegpu";
import type { GlBuffer } from "./buffer";
import type { Bound, Descriptor, Entry, Glsl } from "./glsl";
import type { GlTexture, GlView } from "./texture";
import { lazily } from "../lazily";
import { glslOf } from "./glsl";

/** Draws with a shader in WebGL, as a pipeline of TypeGPU does. */

/** What a shader can be given. */
export type GlResource = GlBuffer | GlTexture | GlView | WebGLSampler;

export interface GlGroup {
  readonly layout: TgpuBindGroupLayout;
  readonly entries: Readonly<Record<string, GlResource>>;
}

interface Attachment {
  readonly view: GlTexture | GlView;
  readonly loadOp?: "load" | "clear" | undefined;
}

export interface GlPipeline {
  readonly with: (group: GlGroup) => GlPipeline;
  readonly withColorAttachment: (attachment: Attachment) => GlPipeline;
  readonly draw: (vertices: number, instances?: number) => void;
}

function compile(gl: WebGL2RenderingContext, type: number, source: string) {
  const shader = gl.createShader(type);
  if (!shader) throw new Error("The GPU was lost");
  gl.shaderSource(shader, source);
  gl.compileShader(shader);
  return shader;
}

/** Links a program. What is wrong is asked last, as the answer takes long. */
function link(gl: WebGL2RenderingContext, { vertex, fragment }: Glsl) {
  const shaders = [
    compile(gl, gl.VERTEX_SHADER, vertex),
    compile(gl, gl.FRAGMENT_SHADER, fragment),
  ];
  const program = gl.createProgram();
  shaders.forEach((shader) => gl.attachShader(program, shader));
  gl.linkProgram(program);
  if (!gl.getProgramParameter(program, gl.LINK_STATUS)) {
    const logs = shaders.map((shader) => gl.getShaderInfoLog(shader));
    const said = [gl.getProgramInfoLog(program), ...logs].filter(Boolean);
    throw new Error(`A shader does not run here: ${said.join(" ")}`);
  }
  shaders.forEach((shader) => gl.deleteShader(shader));
  return program;
}

interface Input extends Bound {
  readonly location: WebGLUniformLocation;
}

/** A program, and where it takes what it reads. Nothing reads some of that. */
function createProgram(gl: WebGL2RenderingContext, descriptor: Descriptor) {
  const glsl = glslOf(descriptor);
  const program = link(gl, glsl);
  const inputs = glsl.bounds.flatMap((bound): Input[] => {
    const location = gl.getUniformLocation(program, bound.name);
    return location ? [{ ...bound, location }] : [];
  });
  return { program, inputs };
}

const isView = (resource: GlResource): resource is GlView =>
  "layer" in resource;
const isTexture = (resource: GlResource): resource is GlTexture =>
  "framebufferOf" in resource;
const isBuffer = (resource: GlResource): resource is GlBuffer =>
  "words" in resource;

const viewOf = (view: GlTexture | GlView): GlView =>
  isView(view) ? view : { texture: view, layer: 0 };

function resourceOf(groups: readonly GlGroup[], { layout, key }: Entry) {
  const found = groups.find((group) => group.layout === layout)?.entries[key];
  if (!found) throw new Error(`A shader was not given its ${key}`);
  return found;
}

/** Gives a program one of the things it reads, and says if it took a unit. */
function give(
  gl: WebGL2RenderingContext,
  groups: readonly GlGroup[],
  input: Input,
  unit: number,
): boolean {
  const resource = resourceOf(groups, input);
  if (isBuffer(resource)) {
    if (input.kind === "uniform") {
      gl.uniform4uiv(input.location, resource.words());
      return false;
    }
    gl.activeTexture(gl.TEXTURE0 + unit);
    gl.bindTexture(gl.TEXTURE_2D, resource.texture());
    gl.bindSampler(unit, null);
  } else if (isView(resource) || isTexture(resource)) {
    const { texture } = viewOf(resource);
    gl.activeTexture(gl.TEXTURE0 + unit);
    gl.bindTexture(texture.target, texture.raw);
    const sampler = input.sampler && resourceOf(groups, input.sampler);
    gl.bindSampler(unit, sampler ?? null);
  }
  gl.uniform1i(input.location, unit);
  return true;
}

type Blend = GPUBlendState | undefined;

/** How what is drawn goes with what is there. */
function setBlend(gl: WebGL2RenderingContext, blend: Blend) {
  if (!blend) {
    gl.disable(gl.BLEND);
    return;
  }
  const factors: Readonly<Record<string, number>> = {
    ...{ zero: gl.ZERO, one: gl.ONE, "src-alpha": gl.SRC_ALPHA },
    "one-minus-src-alpha": gl.ONE_MINUS_SRC_ALPHA,
  };
  const operations: Readonly<Record<string, number>> = {
    ...{ add: gl.FUNC_ADD, min: gl.MIN, max: gl.MAX },
  };
  const factor = (name = "one") => factors[name] ?? gl.ONE;
  const operation = (name = "add") => operations[name] ?? gl.FUNC_ADD;
  const { color, alpha } = blend;
  gl.enable(gl.BLEND);
  gl.blendEquationSeparate(
    operation(color.operation),
    operation(alpha.operation),
  );
  gl.blendFuncSeparate(
    ...([factor(color.srcFactor), factor(color.dstFactor)] as const),
    ...([factor(alpha.srcFactor), factor(alpha.dstFactor)] as const),
  );
}

/** Aims what is drawn at a texture, which is emptied first unless it is kept. */
function aimAt(gl: WebGL2RenderingContext, { view, loadOp }: Attachment) {
  const { texture, layer } = viewOf(view);
  const [width = 1, height = 1] = texture.props.size;
  gl.bindFramebuffer(gl.FRAMEBUFFER, texture.framebufferOf(layer));
  gl.viewport(0, 0, width, height);
  if (loadOp === "load") return;
  gl.clearColor(0, 0, 0, 0);
  gl.clear(gl.COLOR_BUFFER_BIT);
}

/** Each pipeline draws on one thing, and says how. */
const isTarget = (
  targets: Descriptor["targets"],
): targets is { readonly blend?: GPUBlendState } =>
  typeof targets === "object" && "format" in targets;

const blendOf = ({ targets }: Descriptor): Blend =>
  isTarget(targets) ? targets.blend : undefined;

/** The shader is made for the first drawing: many are never used. */
export function createGlPipeline(
  gl: WebGL2RenderingContext,
  descriptor: Descriptor,
): GlPipeline {
  const prepared = lazily(() => createProgram(gl, descriptor));
  const isStrip = descriptor.primitive?.topology === "triangle-strip";
  const shape = isStrip ? gl.TRIANGLE_STRIP : gl.TRIANGLES;
  const blend = blendOf(descriptor);

  const pipelineOf = (
    groups: readonly GlGroup[],
    attachment: Attachment | null,
  ): GlPipeline => ({
    with: (group) => pipelineOf([group, ...groups], attachment),
    withColorAttachment: (next) => pipelineOf(groups, next),
    draw(vertices, instances = 1) {
      if (!attachment) throw new Error("There is nothing to draw on");
      const { program, inputs } = prepared();
      gl.useProgram(program);
      let unit = 0;
      for (const input of inputs) {
        if (give(gl, groups, input, unit)) unit++;
      }
      aimAt(gl, attachment);
      setBlend(gl, blend);
      gl.drawArraysInstanced(shape, 0, vertices, instances);
    },
  });
  return pipelineOf([], null);
}
