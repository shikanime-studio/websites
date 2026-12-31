import type { Level } from "./level";
import { CellStep, Channels, inside, Pixel, Square } from "./level";

/** How often everything is compared again, in the smallest copy and later. */
const FirstRounds = 6;
const LaterRounds = 3;
/** How much a source of another brightness counts against it. */
const ToneWeight = 0.15;
/** How much a source counts against it that is strange beside the hole. */
const StrangeWeight = 4000;
/** How much of that still counts where only details are looked for. */
const LaterStrangeness = 0.07;
/** A color that this part of what is beside the hole has is not strange. */
const UsualPart = 0.25;
/** The part that is taken for a color that nothing there has. */
const RarestPart = 0.002;
/** How far apart two colors are that are still about alike, squared. */
const AlikeColor = 400;
/** How far from the hole a pixel is that is right beside it. */
const Beside = 2;
/** How many of those pixels to compare with. */
const MostAround = 400;

/** A hole longer than this, in times as long as it is wide, is cut into parts. */
const PartLength = 0.75;
const MostParts = 6;
/** How far to both sides of its middle a part looks beside it, in parts. */
const PartReach = 1;

/** For a square, how strange each source would be there. */
type Strangeness = (cell: number) => Float32Array;

/** The squares that a hole needs in one copy, and where each comes from. */
export class LevelFill {
  readonly columns: number;
  readonly cells: Array<{ column: number; row: number; x: number; y: number }> =
    [];
  readonly index: Int32Array;
  readonly offsets: Int32Array;
  readonly sources: Uint8Array;
  readonly filled: Float32Array;

  readonly level: Level;

  constructor(level: Level) {
    this.level = level;
    const { width, height, marks, colors } = level;
    this.columns = Math.ceil(width / CellStep) + 1;
    const rows = Math.ceil(height / CellStep) + 1;
    this.index = new Int32Array(this.columns * rows).fill(-1);
    this.filled = colors.slice();
    for (let row = 0; row < rows; row++) {
      for (let column = 0; column < this.columns; column++) {
        const [x, y] = [column * CellStep, row * CellStep];
        const isNeeded = Square.some(
          ({ across, down }) =>
            inside(level, x + across, y + down) &&
            marks[(y + down) * width + x + across] === Pixel.hole,
        );
        if (!isNeeded) continue;
        this.index[row * this.columns + column] = this.cells.length;
        this.cells.push({ column, row, x, y });
      }
    }
    this.offsets = new Int32Array(this.cells.length * 2);
    // Where a whole square is on the photo, and nothing of it is a hole.
    const sums = new Int32Array((width + 1) * (height + 1));
    for (let y = 0; y < height; y++) {
      for (let x = 0, line = 0; x < width; x++) {
        line += Number(marks[y * width + x] !== Pixel.known);
        sums[(y + 1) * (width + 1) + x + 1] =
          sums[y * (width + 1) + x + 1]! + line;
      }
    }
    this.sources = new Uint8Array(width * height);
    const reach = CellStep - 1;
    for (let y = reach; y < height - reach; y++) {
      for (let x = reach; x < width - reach; x++) {
        const at = (row: number, column: number) =>
          sums[row * (width + 1) + column]!;
        const [left, right] = [x - reach, x + reach + 1];
        const [top, bottom] = [y - reach, y + reach + 1];
        const count =
          at(bottom, right) - at(top, right) - at(bottom, left) + at(top, left);
        this.sources[y * width + x] = Number(count === 0);
      }
    }
  }

  /** Whether there is anything to copy. */
  get hasSources() {
    return this.sources.includes(1);
  }

  isSource(x: number, y: number) {
    return (
      inside(this.level, x, y) && this.sources[y * this.level.width + x] === 1
    );
  }

  /** The known pixels right beside the hole. */
  private pixelsAround(): readonly number[] {
    const { width, marks } = this.level;
    const steps = Array.from({ length: 2 * Beside + 1 }, (_, i) => i - Beside);
    return Array.from(marks.keys()).filter((at) => {
      if (marks[at] !== Pixel.known) return false;
      const [x, y] = [at % width, Math.floor(at / width)];
      return steps.some((down) =>
        steps.some(
          (across) =>
            inside(this.level, x + across, y + down) &&
            marks[at + down * width + across] === Pixel.hole,
        ),
      );
    });
  }

  /**
   * How strange each source is, for each square. A long hole, as someone who
   * stands on a floor leaves, is cut into parts, each with what is beside it:
   * the floor is rare around them, but not at their feet.
   */
  private strangeness(): Strangeness {
    const { width } = this.level;
    const around = this.pixelsAround();
    const [xs, ys] = [
      this.cells.map(({ x }) => x),
      this.cells.map(({ y }) => y),
    ].map((all) => {
      const least = all.reduce((a, b) => Math.min(a, b), Infinity);
      return { least, long: all.reduce((a, b) => Math.max(a, b), 0) - least };
    });
    const isTall = ys!.long >= xs!.long;
    const { least, long } = isTall ? ys! : xs!;
    const area = this.cells.length * CellStep ** 2;
    const wide =
      Math.max(area / Math.max(long, CellStep), CellStep) * PartLength;
    const parts = Math.min(Math.max(Math.round(long / wide), 1), MostParts);
    const partOf = (x: number, y: number) =>
      ((isTall ? y : x) - least) / Math.max(long / parts, 1) - 0.5;
    const maps = Array.from({ length: parts }, (_, part) => {
      const near = around.filter((at) => {
        const [x, y] = [at % width, Math.floor(at / width)];
        return Math.abs(partOf(x, y) - part) <= PartReach;
      });
      return this.strangeTo(near.length > 0 ? near : around, parts);
    });
    return (cell) => {
      const { x, y } = this.cells[cell]!;
      const part = Math.round(partOf(x, y));
      return maps[Math.min(Math.max(part, 0), parts - 1)]!;
    };
  }

  /**
   * How unlike what is right beside the hole each source is. In the middle of a
   * hole there is nothing to compare with but what was put there before, so a
   * source at the edge of a person would lead on into them. A pixel is strange if
   * few of those beside the hole have its color, and a source as much as its
   * pixels are.
   */
  private strangeTo(all: readonly number[], parts: number): Float32Array {
    const { width, marks, colors } = this.level;
    const every = Math.ceil((all.length * parts) / MostAround);
    const around = all.filter((_, i) => i % every === 0);
    const byPixel = new Float32Array(marks.length);
    const strange = new Float32Array(marks.length);
    if (around.length === 0) return strange;
    marks.forEach((mark, at) => {
      if (mark !== Pixel.known) return;
      let like = 0;
      for (const other of around) {
        const red = colors[at * 3]! - colors[other * 3]!;
        const green = colors[at * 3 + 1]! - colors[other * 3 + 1]!;
        const blue = colors[at * 3 + 2]! - colors[other * 3 + 2]!;
        const unlike = red * red + green * green + blue * blue;
        like += (AlikeColor / (AlikeColor + unlike)) ** 2;
      }
      const part = like / around.length + RarestPart;
      byPixel[at] = StrangeWeight * Math.max(0, Math.log(UsualPart / part));
    });
    this.sources.forEach((isSource, at) => {
      if (isSource === 0) return;
      for (const { across, down, share } of Square) {
        strange[at]! +=
          (share / CellStep ** 2) * byPixel[at + down * width + across]!;
      }
    });
    return strange;
  }

  /** How unlike a square and a place are, up to `most`. */
  private cost(
    known: {
      count: number;
      at: Int32Array;
      by: Int32Array;
      weight: Float32Array;
      total: number;
    },
    x: number,
    y: number,
    most: number,
  ): number {
    const { width, colors } = this.level;
    const source = y * width + x;
    let [red, green, blue, squares] = [0, 0, 0, 0];
    const limit = most * known.total;
    for (let i = 0; i < known.count; i++) {
      const [at, from] = [known.at[i]! * 3, (source + known.by[i]!) * 3];
      const weight = known.weight[i]!;
      const r = this.filled[at]! - colors[from]!;
      const g = this.filled[at + 1]! - colors[from + 1]!;
      const b = this.filled[at + 2]! - colors[from + 2]!;
      red += weight * r;
      green += weight * g;
      blue += weight * b;
      squares += weight * (r * r + g * g + b * b);
    }
    const tone = (red * red + green * green + blue * blue) / known.total;
    const cost = squares - tone * (1 - ToneWeight);
    return cost < limit ? cost / known.total : Infinity;
  }

  private readonly known = {
    count: 0,
    total: 0,
    at: new Int32Array(Square.length),
    by: new Int32Array(Square.length),
    weight: new Float32Array(Square.length),
  };

  /** What of a square there is to compare. */
  private look(cell: number, trust?: Float32Array) {
    const { width, marks } = this.level;
    const { x, y } = this.cells[cell]!;
    const { known } = this;
    known.count = 0;
    known.total = 0;
    for (const { across, down } of Square) {
      if (!inside(this.level, x + across, y + down)) continue;
      const at = (y + down) * width + x + across;
      const weight = trust ? trust[at]! : marks[at] === Pixel.hole ? 1 : 2;
      if (weight === 0) continue;
      known.at[known.count] = at;
      known.by[known.count] = down * width + across;
      known.weight[known.count] = weight;
      known.count += 1;
      known.total += weight;
    }
    return known;
  }

  /** Compares a square with every place there is. */
  private searchAll(cell: number, strange: Strangeness, trust?: Float32Array) {
    const known = this.look(cell, trust);
    const strangeHere = strange(cell);
    const { x, y } = this.cells[cell]!;
    let [best, across, down] = [Infinity, 0, 0];
    if (known.count === 0) return;
    const { width, height } = this.level;
    for (let toY = 0; toY < height; toY++) {
      for (let toX = 0; toX < width; toX++) {
        if (this.sources[toY * width + toX] === 0) continue;
        const alike = this.cost(known, toX, toY, best);
        if (alike === Infinity) continue;
        const cost = alike + strangeHere[toY * width + toX]!;
        if (cost < best) [best, across, down] = [cost, toX - x, toY - y];
      }
    }
    if (best < Infinity) {
      this.offsets[cell * 2] = across;
      this.offsets[cell * 2 + 1] = down;
    }
  }

  /** From the edge inwards, the square of which the most is known first. */
  start() {
    const { width, marks, colors } = this.level;
    const trust = Float32Array.from(marks, (mark) =>
      Number(mark !== Pixel.hole),
    );
    const strange = this.strangeness();
    const open = new Set(this.cells.keys());
    while (open.size > 0) {
      let [next, most] = [-1, -1];
      for (const cell of open) {
        const { total } = this.look(cell, trust);
        if (total > most) [next, most] = [cell, total];
      }
      open.delete(next);
      this.searchAll(next, strange, trust);
      const { x, y } = this.cells[next]!;
      const [across, down] = [
        this.offsets[next * 2]!,
        this.offsets[next * 2 + 1]!,
      ];
      if (!this.isSource(x + across, y + down)) continue;
      const sure = (most / Square.length) * 0.9;
      for (const by of Square) {
        if (!inside(this.level, x + by.across, y + by.down)) continue;
        const at = (y + by.down) * width + x + by.across;
        if (trust[at]! > 0) continue;
        trust[at] = sure;
        const from = at + down * width + across;
        for (const channel of Channels) {
          this.filled[at * 3 + channel] = colors[from * 3 + channel]!;
        }
      }
    }
    this.improve(FirstRounds, true, strange);
  }

  /** What was found in a copy of half the size is where to look first. */
  goOn(smaller: LevelFill) {
    this.cells.forEach(({ x, y }, cell) => {
      const [column, row] = [
        Math.round(x / 2 / CellStep),
        Math.round(y / 2 / CellStep),
      ];
      let best = Infinity;
      for (let to = 0; to < smaller.cells.length; to++) {
        const one = smaller.cells[to]!;
        const away = Math.hypot(one.column - column, one.row - row);
        if (away >= best) continue;
        best = away;
        this.offsets[cell * 2] = smaller.offsets[to * 2]! * 2;
        this.offsets[cell * 2 + 1] = smaller.offsets[to * 2 + 1]! * 2;
      }
      this.settle(cell);
    });
    this.blend();
    this.improve(LaterRounds, false, this.strangeness());
  }

  /** Moves a source that is not quite on the photo to where it is. */
  private settle(cell: number) {
    const { x, y } = this.cells[cell]!;
    const [across, down] = [
      this.offsets[cell * 2]!,
      this.offsets[cell * 2 + 1]!,
    ];
    let [best, bestX, bestY] = [Infinity, across, down];
    for (let reach = 0; reach < 64 && best === Infinity; reach += 1) {
      for (let j = -reach; j <= reach; j++) {
        for (let i = -reach; i <= reach; i++) {
          if (Math.max(Math.abs(i), Math.abs(j)) !== reach) continue;
          if (!this.isSource(x + across + i, y + down + j)) continue;
          const away = i * i + j * j;
          if (away < best) [best, bestX, bestY] = [away, across + i, down + j];
        }
      }
    }
    this.offsets[cell * 2] = bestX;
    this.offsets[cell * 2 + 1] = bestY;
  }

  private improve(rounds: number, everywhere: boolean, strange: Strangeness) {
    for (let round = 0; round < rounds; round++) {
      this.blend();
      const before = this.offsets.slice();
      this.cells.forEach((_, cell) => {
        if (everywhere) this.searchAll(cell, strange);
        else this.searchNear(cell, strange, before);
      });
      if (before.every((value, i) => value === this.offsets[i])) break;
    }
    this.blend();
  }

  /** Looks at what this square and those around it had found, and beside it. */
  private searchNear(cell: number, strange: Strangeness, before: Int32Array) {
    const known = this.look(cell);
    const strangeHere = strange(cell);
    const { column, row, x, y } = this.cells[cell]!;
    let [best, bestX, bestY] = [Infinity, 0, 0];
    for (let j = -1; j <= 1; j++) {
      for (let i = -1; i <= 1; i++) {
        const other = this.cellAt(column + i, row + j);
        if (other < 0) continue;
        for (let down = -1; down <= 1; down++) {
          for (let across = -1; across <= 1; across++) {
            const toX = before[other * 2]! + across;
            const toY = before[other * 2 + 1]! + down;
            if (!this.isSource(x + toX, y + toY)) continue;
            const alike = this.cost(known, x + toX, y + toY, best);
            if (alike === Infinity) continue;
            const place = (y + toY) * this.level.width + x + toX;
            const cost = alike + LaterStrangeness * strangeHere[place]!;
            if (cost < best) [best, bestX, bestY] = [cost, toX, toY];
          }
        }
      }
    }
    if (best === Infinity) return;
    this.offsets[cell * 2] = bestX;
    this.offsets[cell * 2 + 1] = bestY;
  }

  cellAt(column: number, row: number) {
    if (column < 0 || column >= this.columns || row < 0) return -1;
    return this.index[row * this.columns + column] ?? -1;
  }

  /** Lays the squares over each other, as they are drawn in the end. */
  private blend() {
    const { width, marks, colors } = this.level;
    marks.forEach((mark, at) => {
      if (mark === Pixel.hole) this.filled.fill(0, at * 3, at * 3 + 3);
    });
    this.cells.forEach(({ x, y }, cell) => {
      const by = this.offsets[cell * 2 + 1]! * width + this.offsets[cell * 2]!;
      for (const one of Square) {
        if (!inside(this.level, x + one.across, y + one.down)) continue;
        const at = (y + one.down) * width + x + one.across;
        if (marks[at] !== Pixel.hole) continue;
        for (const channel of Channels) {
          this.filled[at * 3 + channel]! +=
            one.share * (colors[(at + by) * 3 + channel] ?? 0);
        }
      }
    });
  }
}
