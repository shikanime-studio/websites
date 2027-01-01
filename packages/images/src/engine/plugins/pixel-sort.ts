import tgpu, { d, std } from "typegpu";
import { luma } from "../color-math";
import { definePassPlugin, WorkingFormat } from "../plugin";

/** Everything one dispatch needs, in pixels rather than fractions. */
const Settings = d.struct({
  /** Lines to sort, and how many pixels each has. */
  lines: d.u32,
  length: d.u32,
  longest: d.u32,
  vertical: d.u32,
  low: d.f32,
  high: d.f32,
});

const layout = tgpu.bindGroupLayout({
  settings: { uniform: Settings },
  /** Brightness in the high 16 bits, position along the line in the low 16. */
  cells: { storage: d.arrayOf(d.u32), access: "mutable" },
  source: { texture: d.texture2d(d.f32) },
  target: { storageTexture: d.textureStorage2d(WorkingFormat, "write-only") },
});

const pixelAt = (line: number, position: number): d.v2u => {
  "use gpu";
  if (layout.$.settings.vertical === 1) {
    return d.vec2u(line, position);
  }
  return d.vec2u(position, line);
};

/** How the sorter reaches a line: a buffer on the GPU, an array in tests. */
export interface LineCells {
  readonly read: (index: number) => number;
  readonly write: (index: number, cell: number) => void;
  /** Whether a cell may move. One that may not ends the run before it. */
  readonly isSorted: (cell: number) => boolean;
}

/** Orders each run of a line, of at most `longest` cells, darkest first. */
export function createLineSorter(cells: LineCells) {
  /** Shell sort of `count` cells, in place: short, and with no recursion. */
  const sortRun = (first: number, count: number) => {
    "use gpu";
    let gap = d.u32(count) >>> 1;
    while (gap > 0) {
      for (let i = d.u32(gap); i < count; i++) {
        const cell = cells.read(first + i);
        let j = d.u32(i);
        while (j >= gap && cells.read(first + j - gap) > cell) {
          cells.write(first + j, cells.read(first + j - gap));
          j -= gap;
        }
        cells.write(first + j, cell);
      }
      gap = gap >>> 1;
    }
  };

  return (first: number, length: number, longest: number) => {
    "use gpu";
    let start = d.u32(0);
    while (start < length) {
      let end = d.u32(start);
      while (
        end < length &&
        end - start < longest &&
        cells.isSorted(cells.read(first + end))
      ) {
        end += 1;
      }
      if (end > start) {
        sortRun(first + start, end - start);
        start = end;
      } else {
        start += 1;
      }
    }
  };
}

const sortCells = createLineSorter({
  read: (index) => {
    "use gpu";
    return layout.$.cells[index]!;
  },
  write: (index, cell) => {
    "use gpu";
    layout.$.cells[index] = d.u32(cell);
  },
  isSorted: (cell) => {
    "use gpu";
    const brightness = d.f32(d.u32(cell) >>> 16) / 65535;
    const settings = layout.$.settings;
    return brightness >= settings.low && brightness <= settings.high;
  },
});

/** One invocation sorts one line. */
export const sortLine = tgpu.computeFn({
  workgroupSize: [1],
  in: { id: d.builtin.workgroupId },
})(({ id }) => {
  "use gpu";
  const line = id.x;
  const length = layout.$.settings.length;
  const first = line * length;

  for (let i = d.u32(0); i < length; i++) {
    const texel = std.textureLoad(layout.$.source, pixelAt(line, i), 0);
    const brightness = d.u32(std.saturate(luma(texel.xyz)) * 65535);
    layout.$.cells[first + i] = (brightness << 16) | i;
  }

  sortCells(first, length, layout.$.settings.longest);

  for (let i = d.u32(0); i < length; i++) {
    const from = layout.$.cells[first + i]! & 0xffff;
    const texel = std.textureLoad(layout.$.source, pixelAt(line, from), 0);
    std.textureStore(layout.$.target, pixelAt(line, i), texel);
  }
});

/** The glitch effect: runs of pixels of a line, ordered by brightness. */
export const pixelSort = definePassPlugin({
  id: "pixelSort",
  label: "Pixel sort",
  computes: true,
  icon: "arrow-down-wide-narrow",
  params: {
    length: { label: "Length", default: 0, min: 0, max: 1, step: 0.01 },
    low: {
      label: "From brightness",
      default: 0.25,
      min: 0,
      max: 1,
      step: 0.01,
    },
    high: { label: "To brightness", default: 0.8, min: 0, max: 1, step: 0.01 },
    vertical: { label: "Vertical", default: 0, min: 0, max: 1, step: 1 },
  },
  // A run can start anywhere in the line, so all of the line is needed.
  reach: ({ params }) =>
    params.vertical >= 0.5
      ? { width: 0, height: Infinity }
      : { width: Infinity, height: 0 },
  create: (root) => {
    const pipeline = root.createComputePipeline({ compute: sortLine });
    const settings = root.createBuffer(Settings).$usage("uniform");
    const newCells = (count: number) =>
      root.createBuffer(d.arrayOf(d.u32, count)).$usage("storage");
    let capacity = 0;
    let cells = newCells(1);

    return ({ input, output, width, height, frame, params }) => {
      if (capacity < width * height) {
        cells.destroy();
        capacity = width * height;
        cells = newCells(capacity);
      }
      const isVertical = params.vertical >= 0.5;
      const length = isVertical ? height : width;
      const lines = isVertical ? width : height;
      settings.write({
        lines,
        length,
        longest: Math.max(
          1,
          Math.round(params.length * (isVertical ? frame.height : frame.width)),
        ),
        vertical: Number(isVertical),
        low: params.low,
        high: params.high,
      });
      const group = root.createBindGroup(layout, {
        settings,
        cells,
        source: input.createView(d.texture2d(d.f32)),
        target: output.createView(
          d.textureStorage2d(WorkingFormat, "write-only"),
        ),
      });
      pipeline.with(group).dispatchWorkgroups(lines);
    };
  },
});
