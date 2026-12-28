import type { TgpuRoot, TgpuTextureView } from "typegpu";
import type { Overlay, PeopleMask } from "../graph/overlay";
import type { FoundPeople } from "../graph/people";
import type { Size } from "./framing";
import type { PhotoReader } from "./lens";
import { Equal } from "effect";
import tgpu, { common, d, std } from "typegpu";
import { coverOfPeople } from "../graph/people";
import { fitSize } from "../graph/plan";
import { storedPlaceOf } from "./retouch";

/**
 * Masks of the people in a photo. The maps of who is where are far smaller than
 * the photo, so a mask drawn from them follows the edges of the photo itself: a
 * place takes after those around it that have its color. Each mask has a layer
 * of a texture that lies over the whole photo, as those of the brush do.
 */

/** Pixels of a mask along its longest side, unless the photo is smaller. */
const MaskSide = 4096;
const MaskFormat = "r8unorm";

/** Cells of the map that a place looks at, to each side. */
export const Reach = 3;
/** How near a cell has to be to count, in cells. */
const Near = 1.5;
/** How alike its color has to be, where black and white are 1 apart. */
const Alike = 0.07;
/** What a cell of another color still counts for, if there are no others. */
const Least = 0.0001;

/** How much a cell counts, by how far it is and how much its color differs. */
export const weightOf = (away: d.v2f, difference: d.v3f): number => {
  "use gpu";
  const far = std.dot(away, away) / (2 * Near * Near);
  const unlike = std.dot(difference, difference) / (2 * Alike * Alike);
  return std.exp(-far) * (std.exp(-unlike) + Least);
};

/**
 * Reads a map of `cells` at a place in the photo, along the edges of the photo.
 * `readCell` has the map, `readAround` the color of the photo around a cell and
 * `readPhoto` its color at the place itself.
 */
export const createEdgeReader =
  (
    readCell: (cell: d.v2f) => number,
    readAround: PhotoReader,
    readPhoto: PhotoReader,
  ) =>
  (uv: d.v2f, cells: d.v2f): number => {
    "use gpu";
    const color = readPhoto(uv).xyz;
    const at = uv.mul(cells).sub(0.5);
    const middle = std.floor(at.add(0.5));
    let sum = d.f32(0);
    let total = d.f32(0);
    for (let down = -Reach; down <= Reach; down++) {
      for (let across = -Reach; across <= Reach; across++) {
        const wanted = middle.add(d.vec2f(d.f32(across), d.f32(down)));
        const cell = std.clamp(wanted, d.vec2f(0), cells.sub(1));
        const around = readAround(cell.add(0.5).div(cells)).xyz;
        const weight = weightOf(wanted.sub(at), around.sub(color));
        sum += readCell(cell) * weight;
        total += weight;
      }
    }
    return sum / total;
  };

/** How to get from a place in the upright photo to where it is stored. */
const TurnSchema = d.struct({
  x: d.vec2f,
  y: d.vec2f,
  cells: d.vec2f,
  /** The smaller copy of the photo with pixels as large as the cells. */
  level: d.f32,
});

const layout = tgpu.bindGroupLayout({
  turn: { uniform: TurnSchema },
  cover: { texture: d.texture2d(d.f32) },
  photo: { texture: d.texture2d(d.f32) },
  linear: { sampler: "filtering" },
});

const storedAt = (uv: d.v2f): d.v2f => {
  "use gpu";
  const turn = layout.$.turn;
  const from = uv.sub(0.5);
  return d.vec2f(std.dot(turn.x, from), std.dot(turn.y, from)).add(0.5);
};

const readMap = createEdgeReader(
  (cell) => {
    "use gpu";
    return std.textureLoad(layout.$.cover, d.vec2u(cell), 0).x;
  },
  (uv) => {
    "use gpu";
    return std.textureSampleLevel(
      layout.$.photo,
      layout.$.linear,
      storedAt(uv),
      layout.$.turn.level,
    );
  },
  (uv) => {
    "use gpu";
    return std.textureSampleLevel(
      layout.$.photo,
      layout.$.linear,
      storedAt(uv),
      0,
    );
  },
);

export const peopleFragment = tgpu.fragmentFn({
  in: { uv: d.vec2f },
  out: d.vec4f,
})(({ uv }) => {
  "use gpu";
  return d.vec4f(readMap(uv, layout.$.turn.cells));
});

/** A photo on the GPU, with who was found in it. */
export interface PeopledPhoto extends Size {
  readonly view: TgpuTextureView<d.WgslTexture2d<d.F32>>;
  readonly quarterTurns: number;
  readonly people?: FoundPeople | undefined;
}

/** What a layer shows. It is drawn again only when this changes. */
interface Shown extends Pick<PeopleMask, "person" | "parts"> {
  readonly view: PeopledPhoto["view"];
  readonly people: FoundPeople;
}

const isSame = (a: Shown | undefined, b: Shown): boolean =>
  a?.view === b.view &&
  a.people === b.people &&
  a.person === b.person &&
  Equal.equals(a.parts, b.parts);

/** The masks of one stack of overlays, kept for the next frame. */
export function createPeopleStage(root: TgpuRoot) {
  const pipeline = root.createRenderPipeline({
    vertex: common.fullScreenTriangle,
    fragment: peopleFragment,
    targets: { format: MaskFormat },
  });
  const turn = root.createBuffer(TurnSchema).$usage("uniform");
  const linear = root.createSampler({
    magFilter: "linear",
    minFilter: "linear",
    mipmapFilter: "linear",
  });
  const newMasks = ({ width, height }: Size, layers: number) =>
    root
      .createTexture({ size: [width, height, layers], format: MaskFormat })
      .$usage("sampled", "render");
  let size: Size = { width: 1, height: 1 };
  let masks = newMasks(size, 1);
  let shown: ReadonlyArray<Shown | undefined> = [undefined];

  function drawLayer(
    layer: number,
    { view, people, ...sought }: Shown,
    photo: PeopledPhoto,
  ) {
    const [right, down] = [
      storedPlaceOf(photo.quarterTurns, [1, 0.5]),
      storedPlaceOf(photo.quarterTurns, [0.5, 1]),
    ];
    turn.write({
      x: d.vec2f(right[0] - 0.5, down[0] - 0.5).mul(2),
      y: d.vec2f(right[1] - 0.5, down[1] - 0.5).mul(2),
      cells: d.vec2f(people.width, people.height),
      level: Math.max(0, Math.log2(photo.width / people.width)),
    });
    const cover = root
      .createTexture({
        size: [people.width, people.height],
        format: MaskFormat,
      })
      .$usage("sampled");
    cover.write(coverOfPeople(people, sought));
    pipeline
      .with(
        root.createBindGroup(layout, {
          ...{ turn, linear, photo: view },
          cover: cover.createView(d.texture2d(d.f32)),
        }),
      )
      .withColorAttachment({
        view: masks.createView("render", {
          baseArrayLayer: layer,
          arrayLayerCount: 1,
        }),
      })
      .draw(3);
    cover.destroy();
  }

  return {
    /**
     * Draw the masks that are new. Answers with the layer of each overlay, which
     * is `null` for one that has to wait until the people are found.
     */
    update(
      photo: PeopledPhoto,
      overlays: readonly Overlay[],
    ): ReadonlyArray<number | null> {
      const { view, people } = photo;
      if (!people) return overlays.map(() => null);
      const wanted = overlays.flatMap(({ mask }): Shown[] =>
        mask.kind === "people"
          ? [{ view, people, person: mask.person, parts: mask.parts }]
          : [],
      );
      if (wanted.length > 0) {
        const fitted = fitSize(photo.width, photo.height, MaskSide);
        if (wanted.length > shown.length || !Equal.equals(size, fitted)) {
          masks.destroy();
          size = fitted;
          masks = newMasks(size, wanted.length);
          shown = wanted.map(() => undefined);
        }
        wanted.forEach((one, layer) => {
          if (!isSame(shown[layer], one)) drawLayer(layer, one, photo);
        });
        shown = [...wanted, ...shown.slice(wanted.length)];
      }
      let next = 0;
      return overlays.map(({ mask }) => (mask.kind === "people" ? next++ : 0));
    },
    view: () => masks.createView(d.texture2dArray(d.f32)),
  };
}
