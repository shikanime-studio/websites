import type { TgpuBindGroup, TgpuRoot, TgpuTextureView } from "typegpu";
import type { Overlay, PeopleMask } from "../graph/overlay";
import type { FoundPeople, Outline, PeoplePart, Sought } from "../graph/people";
import type { Size } from "./framing";
import type { PhotoReader } from "./lens";
import type { MaskLayer } from "./masks";
import { Equal } from "effect";
import tgpu, { common, d, std } from "typegpu";
import {
  coverOfPeople,
  HandParts,
  MostPoints,
  outlinesOf,
  PhotoParts,
} from "../graph/people";
import { fitSize } from "../graph/plan";
import {
  createSidesReader,
  createSidesStage,
  decided,
  isCutOut,
  shareOf,
  sidesLayout,
} from "./cut-out";
import {
  allLayersOf,
  createMasks,
  layerOf,
  MaskFormat,
  MaskSide,
} from "./masks";
import { storedPlaceOf } from "./retouch";

/**
 * Masks of the people in a photo. The maps of who is where are far smaller than
 * the photo, so a mask drawn from them follows the edges of the photo itself: a
 * place takes after those around it that have its color. Each mask has a layer
 * of a texture that lies over the whole photo, as those of the brush do.
 *
 * A mask of hair, or one that ends where the backdrop starts, is finer still:
 * see `cut-out.ts`.
 *
 * Eyes and lips are too small for the maps. They come as outlines, which are
 * drawn over what the maps say, where no hair or hand is in front of them.
 */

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

const readCell = (cell: d.v2f): number => {
  "use gpu";
  return std.textureLoad(layout.$.cover, d.vec2u(cell), 0).x;
};

const readAround = (uv: d.v2f): d.v4f => {
  "use gpu";
  return std.textureSampleLevel(
    layout.$.photo,
    layout.$.linear,
    storedAt(uv),
    layout.$.turn.level,
  );
};

const readPhoto = (uv: d.v2f): d.v4f => {
  "use gpu";
  return std.textureSampleLevel(
    layout.$.photo,
    layout.$.linear,
    storedAt(uv),
    0,
  );
};

const readMap = createEdgeReader(readCell, readAround, readPhoto);

export const peopleFragment = tgpu.fragmentFn({
  in: { uv: d.vec2f },
  out: d.vec4f,
})(({ uv }) => {
  "use gpu";
  return d.vec4f(readMap(uv, layout.$.turn.cells));
});

const readDecided = (cell: d.v2f): number => {
  "use gpu";
  return decided(readCell(cell));
};

const readCutOut = createEdgeReader(readDecided, readAround, readPhoto);

const readSide = createSidesReader(readDecided, readAround, () => {
  "use gpu";
  return d.vec2f(layout.$.turn.cells);
});

/** The colors in a mask, or outside of it, around each cell of the map. */
export const sidesFragment = tgpu.fragmentFn({
  in: { position: d.builtin.position },
  out: d.vec4f,
})(({ position }) => {
  "use gpu";
  return readSide(position.xy);
});

/** A mask that ends at the backdrop, with the hairs that no map has. */
export const cutOutFragment = tgpu.fragmentFn({
  in: { uv: d.vec2f },
  out: d.vec4f,
})(({ uv }) => {
  "use gpu";
  const linear = layout.$.linear;
  return d.vec4f(
    shareOf(
      readPhoto(uv).xyz,
      std.textureSampleLevel(sidesLayout.$.inside, linear, uv, 0),
      std.textureSampleLevel(sidesLayout.$.outside, linear, uv, 0),
      readCutOut(uv, layout.$.turn.cells),
    ),
  );
});

/**
 * How far a place is from a closed line, or less than zero inside of it. The
 * line is made of `count` edges, each from its first two numbers to the others.
 */
export const createLineReader =
  (readEdge: (index: number) => d.v4f) =>
  (at: d.v2f, count: number): number => {
    "use gpu";
    let nearest = d.f32(1e9);
    let side = d.f32(1);
    for (let i = d.u32(0); i < count; i++) {
      const edge = readEdge(i);
      const along = edge.zw.sub(edge.xy);
      const from = at.sub(edge.xy);
      const by = std.dot(from, along) / std.max(std.dot(along, along), 1e-12);
      const away = from.sub(along.mul(std.saturate(by)));
      nearest = std.min(nearest, std.dot(away, away));
      // Each edge that a level line from here crosses changes the side.
      const isFromBelow = edge.y > at.y;
      const isToBelow = edge.w > at.y;
      if (isFromBelow !== isToBelow) {
        const crossing = edge.x + (along.x * (at.y - edge.y)) / along.y;
        if (at.x < crossing) {
          side = -side;
        }
      }
    }
    return side * std.sqrt(nearest);
  };

const LineSchema = d.struct({
  /** In heights of the photo, so that far is as far in every direction. */
  edges: d.arrayOf(d.vec4f, MostPoints),
  count: d.u32,
  soft: d.f32,
  aspect: d.f32,
  /** The part of the photo that it can show in: the first corner, the last. */
  box: d.vec4f,
});
const lineLayout = tgpu.bindGroupLayout({ line: { uniform: LineSchema } });

const distanceTo = createLineReader((index) => {
  "use gpu";
  return d.vec4f(lineLayout.$.line.edges[index]!);
});

export const lineVertex = tgpu.vertexFn({
  in: { index: d.builtin.vertexIndex },
  out: { position: d.builtin.position, uv: d.vec2f },
})(({ index }) => {
  "use gpu";
  const corner = d.vec2f(
    d.f32(index % 2),
    std.select(d.f32(0), d.f32(1), index > 1),
  );
  const box = lineLayout.$.line.box;
  const uv = std.mix(box.xy, box.zw, corner);
  return {
    position: d.vec4f(uv.x * 2 - 1, 1 - uv.y * 2, 0, 1),
    uv,
  };
});

export const lineFragment = tgpu.fragmentFn({
  in: { uv: d.vec2f },
  out: d.vec4f,
})(({ uv }) => {
  "use gpu";
  const line = lineLayout.$.line;
  const away = distanceTo(uv.mul(d.vec2f(line.aspect, 1)), line.count);
  const inside = 1 - std.smoothstep(-line.soft, line.soft, away);
  if (inside <= 0) {
    return d.vec4f(0);
  }
  return d.vec4f(inside * readMap(uv, layout.$.turn.cells));
});

/** The edges of an outline, and the box that all of it is in. */
export function lineOf(
  { loops, soft: wanted }: Pick<Outline, "loops" | "soft">,
  { width, height }: Size,
): d.Infer<typeof LineSchema> {
  const aspect = width / height;
  // A hard edge is still as wide as a pixel.
  const soft = Math.max(wanted, 0.75 / height);
  const edges = loops.flatMap((loop) =>
    loop.map(([x, y], index) => {
      const [toX, toY] = loop[(index + 1) % loop.length]!;
      return d.vec4f(x * aspect, y, toX * aspect, toY);
    }),
  );
  const [across, down] = [
    loops.flat().map(([x]) => x),
    loops.flat().map(([, y]) => y),
  ];
  const within = (value: number) => Math.min(1, Math.max(0, value));
  return {
    ...{ aspect, soft, count: edges.length },
    edges: Array.from({ length: MostPoints }, (_, i) => edges[i] ?? d.vec4f()),
    box: d.vec4f(
      within(Math.min(...across) - soft / aspect),
      within(Math.min(...down) - soft),
      within(Math.max(...across) + soft / aspect),
      within(Math.max(...down) + soft),
    ),
  };
}

/** What can be of a face, or in front of it and let it show, as glasses do. */
const NotInFront = ["face", "body", "things"] as const;

/**
 * The same for hands. The maps are too coarse for fingertips, which they take for
 * whatever is behind, and hands that wear something have no outlines.
 */
const NotOverHands = [...NotInFront, "clothes", "backdrop"] as const;

const AllHandParts: ReadonlySet<PeoplePart> = new Set(HandParts);

/** A photo on the GPU, with who was found in it. */
export interface PeopledPhoto extends Size {
  readonly view: TgpuTextureView<d.WgslTexture2d<d.F32>>;
  readonly quarterTurns: number;
  readonly people?: FoundPeople | undefined;
}

type MapGroup = TgpuBindGroup<(typeof layout)["entries"]>;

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

/** Tells the shaders how the photo is turned from the one that is stored. */
function turnOf(
  photo: PeopledPhoto,
  people: FoundPeople,
): d.InferInput<typeof TurnSchema> {
  const right = storedPlaceOf(photo.quarterTurns, [1, 0.5]);
  const down = storedPlaceOf(photo.quarterTurns, [0.5, 1]);
  return {
    x: d.vec2f(right[0] - 0.5, down[0] - 0.5).mul(2),
    y: d.vec2f(right[1] - 0.5, down[1] - 0.5).mul(2),
    cells: d.vec2f(people.width, people.height),
    level: Math.max(0, Math.log2(photo.width / people.width)),
  };
}

/** Gives the map of some people to what draws with it. */
function createCovers(root: TgpuRoot) {
  const turn = root.createBuffer(TurnSchema).$usage("uniform");
  const linear = root.createSampler({
    magFilter: "linear",
    minFilter: "linear",
    mipmapFilter: "linear",
  });
  return (photo: PeopledPhoto, people: FoundPeople) => {
    turn.write(turnOf(photo, people));
    return (of: Sought, draw: (group: MapGroup) => void) => {
      const cover = root
        .createTexture({
          size: [people.width, people.height],
          format: MaskFormat,
        })
        .$usage("sampled");
      cover.write(coverOfPeople(people, of));
      draw(
        root.createBindGroup(layout, {
          ...{ turn, linear, photo: photo.view },
          cover: cover.createView(d.texture2d(d.f32)),
        }),
      );
      cover.destroy();
    };
  };
}

/** Draws what a map says, finer where a mask is cut out. */
function createMapDrawing(root: TgpuRoot) {
  const pipelineOf = (fragment: typeof peopleFragment) =>
    root.createRenderPipeline({
      vertex: common.fullScreenTriangle,
      fragment,
      targets: { format: MaskFormat },
    });
  const pipeline = pipelineOf(peopleFragment);
  const cutOutPipeline = root.createRenderPipeline({
    vertex: common.fullScreenTriangle,
    fragment: cutOutFragment,
    targets: { format: MaskFormat },
  });
  const drawSides = createSidesStage(root, sidesFragment);
  return (
    view: MaskLayer,
    group: MapGroup,
    { width, height }: Size,
    parts: Shown["parts"],
  ) => {
    if (!isCutOut(parts)) {
      pipeline.with(group).withColorAttachment({ view }).draw(3);
      return;
    }
    drawSides([width, height], group, (sides) => {
      cutOutPipeline
        .with(group)
        .with(sides)
        .withColorAttachment({ view })
        .draw(3);
    });
  };
}

/** Draws outlines, over what is there or on an empty mask. */
function createLineDrawing(root: TgpuRoot) {
  const most = {
    operation: "max",
    srcFactor: "one",
    dstFactor: "one",
  } as const;
  const pipeline = root.createRenderPipeline({
    vertex: lineVertex,
    fragment: lineFragment,
    primitive: { topology: "triangle-strip" },
    targets: { format: MaskFormat, blend: { color: most, alpha: most } },
  });
  const line = root.createBuffer(LineSchema).$usage("uniform");
  const lineGroup = root.createBindGroup(lineLayout, { line });
  return (
    view: MaskLayer,
    group: MapGroup,
    outlines: readonly Outline[],
    { size, isOver }: { readonly size: Size; readonly isOver: boolean },
  ) => {
    outlines.forEach((outline, index) => {
      line.write(lineOf(outline, size));
      pipeline
        .with(group)
        .with(lineGroup)
        .withColorAttachment({
          view,
          loadOp: isOver || index > 0 ? "load" : "clear",
        })
        .draw(4);
    });
  };
}

/** Draws one mask: what the maps say, and the outlines over that. */
function createPeopleDrawing(root: TgpuRoot) {
  const coversOf = createCovers(root);
  const drawMap = createMapDrawing(root);
  const drawLines = createLineDrawing(root);
  return (
    layer: MaskLayer,
    size: Size,
    { people, person, parts }: Shown,
    photo: PeopledPhoto,
  ) => {
    const sought = { person, parts };
    const withCover = coversOf(photo, people);
    const outlines = outlinesOf(people, sought);
    const hasMap = PhotoParts.some((part) => parts.includes(part));
    if (hasMap || outlines.length === 0) {
      withCover(sought, (group) => drawMap(layer, group, people, parts));
    }
    const isOfHand = ({ part }: Outline) => AllHandParts.has(part);
    const groups = [
      { over: NotInFront, some: outlines.filter((one) => !isOfHand(one)) },
      { over: NotOverHands, some: outlines.filter(isOfHand) },
    ].filter(({ some }) => some.length > 0);
    groups.forEach(({ over, some }, index) => {
      withCover({ person: null, parts: over }, (group) =>
        drawLines(layer, group, some, { size, isOver: hasMap || index > 0 }),
      );
    });
  };
}

/** The masks of one stack of overlays, kept for the next frame. */
export function createPeopleStage(root: TgpuRoot) {
  const draw = createPeopleDrawing(root);
  let size: Size = { width: 1, height: 1 };
  let masks = createMasks(root, size, 1);
  let shown: ReadonlyArray<Shown | undefined> = [undefined];

  /** New masks, unless there are as many of that size. */
  function makeRoom(photo: Size, layers: number) {
    const fitted = fitSize(photo.width, photo.height, MaskSide);
    if (layers <= shown.length && Equal.equals(size, fitted)) return;
    masks.destroy();
    size = fitted;
    masks = createMasks(root, size, layers);
    shown = Array.from({ length: layers }, () => undefined);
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
        makeRoom(photo, wanted.length);
        wanted.forEach((one, layer) => {
          if (isSame(shown[layer], one)) return;
          draw(layerOf(masks, layer), size, one, photo);
        });
        shown = [...wanted, ...shown.slice(wanted.length)];
      }
      let next = 0;
      return overlays.map(({ mask }) => (mask.kind === "people" ? next++ : 0));
    },
    view: () => allLayersOf(masks),
  };
}
