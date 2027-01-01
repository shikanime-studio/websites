import type { ColorEffect, Pass, PhotoEffect } from "../photo-effect";
import { luma } from "@shikanime-studio/images/color-math";
import {
  ColorsMain,
  effectLayoutOf,
  EffectTile,
  paramInShader,
  paramsSchemaOf,
  passesLayoutOf,
  passInShader,
  pictureInShader,
  picturesLayoutOf,
  samplerLayout,
} from "@shikanime-studio/images/effect-layout";
import tgpu, { d, std } from "typegpu";

export type PhotoPixel = PhotoEffect<string, string, string>["pixel"];
export type PassPixel = Pass<string, string, string>["pixel"];

export type ColorPixel = ColorEffect<string>["color"];

/** What draws a pixel of the photo, or four numbers for a pass. */
export type Drawn =
  | { readonly kind: "photo"; readonly pixel: PhotoPixel }
  | { readonly kind: "pass"; readonly pixel: PassPixel };

/** The names that an effect gives. */
export interface Named {
  readonly sliders: readonly string[];
  readonly passes: readonly string[];
  readonly pictures: readonly string[];
}

export interface Shader {
  /** In WGSL. */
  readonly code: string;
  /** The passes that it reads, in their order. */
  readonly reads: readonly string[];
}

/** As the engine weighs them. */
// eslint-disable-next-line names/one-name -- What effects know it by.
export const brightness = luma;

type Layout = ReturnType<typeof effectLayoutOf>;
type PassesLayout = ReturnType<typeof passesLayoutOf>;
type PicturesLayout = ReturnType<typeof picturesLayoutOf>;

/** An object that asks `get` for each of these names, when it is read. */
const readLate = (names: readonly string[], get: (name: string) => unknown) =>
  Object.defineProperties(
    {},
    Object.fromEntries(
      names.map((name) => [name, { enumerable: true, get: () => get(name) }]),
    ),
  );

type PlaceOf = (at: d.v2f) => d.v2i;

/**
 * Where a place of the photo is in what is drawn. An effect may ask for it a
 * hundred times for each pixel, so that the size is only looked up once.
 */
const placeIn = (layout: Layout) => {
  const last = tgpu.privateVar(d.vec2i);
  const begin = () => {
    "use gpu";
    last.$ = d.vec2i(std.textureDimensions(layout.$.source)).sub(1);
  };
  const placeOf = (at: d.v2f): d.v2i => {
    "use gpu";
    const place = d.vec2i(at.sub(layout.$.drawing.origin));
    return std.clamp(place, d.vec2i(0), last.$);
  };
  return { begin, placeOf };
};

/** Reads the photo as it was before the effect. */
const photoReader = (placeOf: PlaceOf, layout: Layout) => {
  const read = (at: d.v2f): d.v3f => {
    "use gpu";
    return std.textureLoad(layout.$.source, placeOf(at), 0).xyz;
  };
  return read;
};

/** Reads the passes, by their names. */
const passReaders = (placeOf: PlaceOf, passesLayout: PassesLayout) => {
  // Only a shader that is being made has them, so they are asked for late.
  const readerOf = (name: string) => {
    const pass = {
      get drawing() {
        return passesLayout.$[passInShader(name)]!;
      },
    };
    return (at: d.v2f): d.v4f => {
      "use gpu";
      return std.textureLoad(pass.drawing, placeOf(at), 0);
    };
  };
  return readerOf;
};

/** Reads the pictures of the effect, by their names. */
const pictureReaders = (layout: Layout, picturesLayout: PicturesLayout) => {
  const readerOf = (name: string) => {
    const picture = {
      get drawing() {
        return picturesLayout.$[pictureInShader(name)]!;
      },
    };
    return (at: d.v2f): d.v4f => {
      "use gpu";
      const size = d.vec2f(std.textureDimensions(picture.drawing, 0));
      const photo = layout.$.drawing.size;
      // It stands or lies as the photo does.
      const isTurned = (size.x - size.y) * (photo.x - photo.y) < 0;
      const covering = std.select(size, size.yx, isTurned);
      // How many pixels of the photo one of the picture covers.
      const scale = std.max(photo.x / covering.x, photo.y / covering.y);
      const from = at.sub(photo.mul(0.5));
      const turned = std.select(from, d.vec2f(from.y, -from.x), isTurned);
      const place = turned.div(size.mul(scale)).add(0.5);
      const smaller = std.max(0, -std.log2(scale));
      return std.textureSampleLevel(
        picture.drawing,
        samplerLayout.$.smooth,
        place,
        smaller,
      );
    };
  };
  return readerOf;
};

/** The size of the photo, and of what is drawn of it. */
const drawingOf = (layout: Layout) => {
  const drawing = {
    get size() {
      return layout.$.drawing.size;
    },
    get unit() {
      return layout.$.drawing.unit;
    },
    get round() {
      return layout.$.drawing.round;
    },
    get scale() {
      return layout.$.drawing.scale;
    },
  };
  return drawing;
};

/** What starts the shader for each tile of the photo, or of a pass. */
const mainsWith = (layout: Layout, begin: () => void) => ({
  photo: (colorAt: (at: d.v2f) => d.v3f) =>
    tgpu.computeFn({
      workgroupSize: [EffectTile, EffectTile],
      in: { id: d.builtin.globalInvocationId },
    })(({ id }) => {
      "use gpu";
      const size = std.textureDimensions(layout.$.target);
      if (id.x >= size.x || id.y >= size.y) {
        return;
      }
      begin();
      const at = d.vec2f(id.xy).add(0.5).add(layout.$.drawing.origin);
      const before = std.textureLoad(layout.$.source, id.xy, 0);
      // Colors that a screen can't show are below black, and stay so. An effect
      // makes none of its own.
      const darkest = std.min(before.xyz, d.vec3f(0));
      const color = std.max(colorAt(at), darkest);
      std.textureStore(layout.$.target, id.xy, d.vec4f(color, before.w));
    }),
  pass: (numbersAt: (at: d.v2f) => d.v4f) =>
    tgpu.computeFn({
      workgroupSize: [EffectTile, EffectTile],
      in: { id: d.builtin.globalInvocationId },
    })(({ id }) => {
      "use gpu";
      const size = std.textureDimensions(layout.$.target);
      if (id.x >= size.x || id.y >= size.y) {
        return;
      }
      begin();
      const at = d.vec2f(id.xy).add(0.5).add(layout.$.drawing.origin);
      std.textureStore(layout.$.target, id.xy, numbersAt(at));
    }),
});

/** The shader that draws an effect, or one of its passes. */
export function shaderOf(drawn: Drawn, named: Named): Shader {
  const layout = effectLayoutOf(named.sliders);
  const { begin, placeOf } = placeIn(layout);
  const readerOf = passReaders(placeOf, passesLayoutOf(named.passes));
  const pictureOf = pictureReaders(layout, picturesLayoutOf(named.pictures));
  const reads = new Set<string>();
  const readers = new Map(named.passes.map((name) => [name, readerOf(name)]));
  const pictures = new Map(
    named.pictures.map((name) => [name, pictureOf(name)]),
  );
  const tools = {
    sliders: readLate(
      named.sliders,
      (name) => layout.$.params[paramInShader(name)],
    ),
    drawing: drawingOf(layout),
    read: photoReader(placeOf, layout),
    passes: readLate(named.passes, (name) => {
      reads.add(name);
      return readers.get(name);
    }),
    pictures: readLate(named.pictures, (name) => pictures.get(name)),
    brightness,
  };
  const mainOf = mainsWith(layout, begin);
  const main =
    drawn.kind === "photo"
      ? mainOf.photo(drawn.pixel(tools))
      : mainOf.pass(drawn.pixel(tools));
  const code = tgpu.resolve([main]);
  return { code, reads: named.passes.filter((name) => reads.has(name)) };
}

/** The same as an effect that draws by itself: of each pixel, its color. */
export const pixelOfColor =
  (color: ColorPixel): PhotoPixel =>
  ({ sliders, brightness, read, drawing }) => {
    const colorAt = color({ sliders, brightness });
    return (at) => {
      "use gpu";
      return colorAt(read(at), at.div(drawing.size));
    };
  };

/**
 * The function of an effect of colors, and all that it needs, for the engine to
 * have in a larger shader. It is given the sliders one by one.
 */
export function colorsOf(color: ColorPixel, names: readonly string[]): string {
  const Sliders = paramsSchemaOf(names);
  const now = tgpu.privateVar(Sliders);
  const sliders = readLate(names, (name) => now.$[paramInShader(name)]);
  const colorAt = color({ sliders, brightness });
  const given = names.map((_, at) => `slider${at}: f32`).join(", ");
  const values = names.map((_, at) => `slider${at}`).join(", ");
  const inner = tgpu.fn(
    [d.vec3f, d.vec2f],
    d.vec3f,
  )((before, place) => {
    "use gpu";
    return colorAt(before, place);
  });
  return tgpu.resolve({
    externals: { Sliders, now, inner },
    template: `\nfn ${ColorsMain}(color: vec3f, place: vec2f, ${given}) -> vec3f {
  now = Sliders(${values});
  return inner(color, place);
}`,
  });
}
