import type {
  ColorPlugin,
  ParamValues,
  PassPlugin,
  RenderPlugin,
} from "../plugin";
import type { Memory, PictureName } from "./memory";
import type { Overlay } from "./overlay";
import type { Step } from "./plan";
import { isActive, paramValues } from "../plugin";

/**
 * Draws the steps of a plan, and only those that the memory has no picture of.
 * Each draws into a new picture. It gives back the one that it started from,
 * unless something else still needs it or the memory keeps it.
 *
 * What is kept is the last picture that did not change since the drawings
 * before. All that follows it changes with each drawing, and what is before it
 * is not needed again.
 */

/** What does the drawing. Pictures that are taken are not empty. */
export interface Painter<P> {
  readonly take: () => P;
  readonly release: (picture: P) => void;
  /** The photo in its frame, before all steps. */
  readonly frame: (output: P) => void;
  /** The colors of some overlays that follow each other. */
  readonly color: (
    input: P,
    output: P,
    from: number,
    to: number,
    isMasked: boolean,
  ) => void;
  readonly pass: (drawn: {
    readonly plugin: PassPlugin;
    readonly index: number;
    readonly params: ParamValues;
    readonly input: P;
    readonly output: P;
    readonly mask: () => P;
    readonly people: () => P;
  }) => void;
  /** What the mask of an overlay covers. */
  readonly cover: (below: P, output: P, index: number) => void;
  /** Where people are, which is the same for every overlay. */
  readonly people: (below: P, output: P) => void;
  /** Lays what was drawn aside over the picture, through the mask. */
  readonly composite: (below: P, drawn: P, output: P, index: number) => void;
  /** Adds the next branch of a split to those before it. */
  readonly blend: (
    split: Extract<Step, { kind: "split" }>,
    place: number,
    pictures: {
      readonly source: P;
      readonly blended: P;
      readonly branch: P;
    },
    output: P,
  ) => void;
}

/** What is drawn, and where to. */
export interface Drawn<P> {
  readonly painter: Painter<P>;
  readonly memory: Memory<P>;
  readonly overlays: readonly Overlay[];
  readonly plugins: readonly RenderPlugin[];
  /** All that changes the photo before its steps, as text. */
  readonly photo: string;
  /** Tells plugins of one name apart, and what is loaded of a picture. */
  readonly identityOf: (plugin: PassPlugin) => number;
  readonly pictureOf: (id: string | undefined) => number | null;
}

interface Named<P> {
  readonly name: PictureName;
  readonly picture: P;
}

/** One thing that is done to a picture. */
interface Link<P> {
  /** All that its picture depends on, but for the one before it. */
  readonly made: string;
  /** Colors that follow each other are drawn in one go. */
  readonly color?: number;
  /** Draws up to `to`, for colors. */
  readonly draw: (below: Named<P>, to: number) => P;
}

const Everywhere = { mask: { kind: "all" }, opacity: 1 } as const;

const whereOf = ({
  mask,
  range,
  opacity,
}: Pick<Overlay, "mask" | "range" | "opacity">) => [
  mask,
  range ?? null,
  opacity,
];

const isEverywhere = ({ mask, range, opacity }: Overlay) =>
  mask.kind === "all" && !range && opacity === 1;

/** How many of the first ones are drawn in one go. */
function countTogether<P>(links: ReadonlyArray<Link<P>>): number {
  const first = links[0]?.color;
  if (first === undefined) return 1;
  const next = links.findIndex(({ color }, i) => color !== first + i);
  return next === -1 ? links.length : next;
}

type Passes = Extract<Step, { kind: "passes" }>;
type Split = Extract<Step, { kind: "split" }>;
type Colors = Extract<Step, { kind: "color" }>;

/** What every part of a drawing has at hand. */
interface Table<P> extends Drawn<P> {
  readonly colorPlugins: readonly ColorPlugin[];
  /** Gives a picture back, unless the memory keeps it. */
  readonly free: (picture: P) => void;
  /** Draws into a new picture. */
  readonly into: (draw: (output: P) => void) => P;
}

function tableOf<P>(drawn: Drawn<P>): Table<P> {
  const { memory, painter, plugins } = drawn;
  return {
    ...drawn,
    colorPlugins: plugins.filter(
      (plugin): plugin is ColorPlugin => plugin.kind === "color",
    ),
    free: (picture) => {
      if (!memory.holds(picture)) painter.release(picture);
    },
    into: (draw) => {
      const output = painter.take();
      draw(output);
      return output;
    },
  };
}

const colorsOf = <P>({ colorPlugins }: Table<P>, { modules }: Overlay) =>
  colorPlugins
    .filter((plugin) => isActive(plugin, modules))
    .map((plugin) => [plugin.id, paramValues(plugin, modules)]);

const colorMade = <P>(
  table: Table<P>,
  index: number,
  where: ReturnType<typeof whereOf>,
) => JSON.stringify(["color", colorsOf(table, table.overlays[index]!), where]);

function passMade<P>(
  { overlays, identityOf, pictureOf }: Table<P>,
  index: number,
  plugin: PassPlugin,
) {
  const overlay = overlays[index]!;
  return [
    ...[identityOf(plugin), paramValues(plugin, overlay.modules)],
    ...[overlay.picture, ...(plugin.pictures ?? [])].map(pictureOf),
    plugin.looksAtMask ? whereOf(overlay) : null,
  ];
}

/** The last picture that the memory still has, and how many come before it. */
function lastKnown<P>(memory: Memory<P>, names: readonly PictureName[]) {
  for (let at = names.length; at > 0; at--) {
    const known = memory.recall(names[at - 1]!);
    if (known !== undefined) return { at, known };
  }
  return { at: 0, known: undefined };
}

function namesOf<P>(
  memory: Memory<P>,
  start: PictureName,
  links: ReadonlyArray<Link<P>>,
) {
  const names: PictureName[] = [];
  for (const { made } of links) {
    names.push(memory.name(names.at(-1) ?? start, made));
  }
  return names;
}

/**
 * Does one thing after the other, from the last picture that is kept. `open`
 * gives the one to start from, and is told whether it is the last that stayed
 * the same. The caller frees that one.
 */
function follow<P>(
  { memory, free }: Table<P>,
  start: PictureName,
  open: (isSteadyEnd: boolean) => P,
  links: ReadonlyArray<Link<P>>,
): P {
  const names = namesOf(memory, start, links);
  const { at: reached, known } = lastKnown(memory, names);
  const steady = names.map(memory.isSteady).lastIndexOf(true) + 1;
  const first = known ?? open(steady === 0);
  let at = reached;
  let picture = first;
  const goTo = (end: number) => {
    while (at < end) {
      const { color, draw } = links[at]!;
      const to = at + countTogether(links.slice(at, end));
      const below = { name: names[at - 1] ?? start, picture };
      const drawn = draw(below, (color ?? 0) + to - at);
      if (picture !== first) free(picture);
      picture = drawn;
      at = to;
    }
  };
  if (steady > at) {
    goTo(steady);
    memory.keep(names[steady - 1]!, picture);
  }
  goTo(names.length);
  return picture;
}

/** The colors of an overlay that has other passes too, wherever its mask is. */
function colorsAside<P>(table: Table<P>, index: number): Array<Link<P>> {
  if (colorsOf(table, table.overlays[index]!).length === 0) return [];
  return [
    {
      made: colorMade(table, index, whereOf(Everywhere)),
      draw: ({ picture }) =>
        table.into((output) =>
          table.painter.color(picture, output, index, index + 1, false),
        ),
    },
  ];
}

/** A picture that is drawn once somebody asks for it, and then kept. */
function onceAsked<P>({ into, free }: Table<P>, draw: (output: P) => void) {
  let drawn: P | undefined;
  return {
    get: () => (drawn ??= into(draw)),
    free: () => {
      if (drawn !== undefined) free(drawn);
    },
  };
}

/** Draws an overlay at full strength, wherever its mask is. */
function aside<P>(
  table: Table<P>,
  below: Named<P>,
  { index, plugins }: Passes,
): P {
  const { painter, overlays, into } = table;
  const mask = onceAsked(table, (output) =>
    painter.cover(below.picture, output, index),
  );
  const people = onceAsked(table, (output) =>
    painter.people(below.picture, output),
  );
  const passes = plugins.map((plugin): Link<P> => ({
    made: JSON.stringify([
      ...["pass", passMade(table, index, plugin)],
      // Its mask can go by the colors of what is below all of these.
      plugin.looksAtMask ? below.name : null,
    ]),
    draw: ({ picture: input }) =>
      into((output) =>
        painter.pass({
          ...{ plugin, index, input, output },
          ...{ mask: mask.get, people: people.get },
          params: paramValues(plugin, overlays[index]!.modules),
        }),
      ),
  }));
  const drawn = follow(table, below.name, () => below.picture, [
    ...colorsAside(table, index),
    ...passes,
  ]);
  mask.free();
  people.free();
  return drawn;
}

/** Draws every branch from the same picture. */
function split<P>(table: Table<P>, source: Named<P>, step: Split): P {
  const { painter, into, free } = table;
  let blended = source.picture;
  for (const [place, steps] of step.branches.entries()) {
    const links = linksOf(table, steps);
    const branch = follow(table, source.name, () => source.picture, links);
    const pictures = { source: source.picture, blended, branch };
    const output = into((output) =>
      painter.blend(step, place, pictures, output),
    );
    if (branch !== source.picture) free(branch);
    if (blended !== source.picture) free(blended);
    blended = output;
  }
  return blended;
}

function splitLink<P>(table: Table<P>, step: Split): Link<P> {
  const branches = step.branches.map((branch) => {
    const made = linksOf(table, branch).map((link) => link.made);
    return `[${made.join()}]`;
  });
  return {
    made: `["${step.blend}",${step.opacity},${branches.join()}]`,
    draw: (source) => split(table, source, step),
  };
}

function colorLinks<P>(table: Table<P>, { from, to }: Colors): Array<Link<P>> {
  const { painter, overlays, into } = table;
  return Array.from({ length: to - from }, (_, i) => ({
    made: colorMade(table, from + i, whereOf(overlays[from + i]!)),
    color: from + i,
    draw: ({ picture }, end) =>
      into((output) => painter.color(picture, output, from + i, end, true)),
  }));
}

function passesLink<P>(table: Table<P>, step: Passes): Link<P> {
  const { painter, overlays, into, free } = table;
  const { index, plugins } = step;
  const overlay = overlays[index]!;
  return {
    made: JSON.stringify([
      ...["passes", whereOf(overlay), colorsOf(table, overlay)],
      ...plugins.map((plugin) => passMade(table, index, plugin)),
    ]),
    draw: (below) => {
      const drawn = aside(table, below, step);
      if (isEverywhere(overlay)) return drawn;
      const output = into((output) =>
        painter.composite(below.picture, drawn, output, index),
      );
      free(drawn);
      return output;
    },
  };
}

function linksOfStep<P>(table: Table<P>, step: Step): Array<Link<P>> {
  switch (step.kind) {
    case "split":
      return [splitLink(table, step)];
    case "color":
      return colorLinks(table, step);
    case "passes":
      return [passesLink(table, step)];
  }
}

function linksOf<P>(table: Table<P>, steps: readonly Step[]): Array<Link<P>> {
  return steps.flatMap((step) => linksOfStep(table, step));
}

/** Starts from the photo in its frame, or from what is kept of its steps. */
function drawSteps<P>(table: Table<P>, steps: readonly Step[]): P {
  const { memory, painter, photo, into, free } = table;
  const start = memory.name(null, photo);
  let framed: P | undefined;
  const open = (isSteadyEnd: boolean) => {
    framed = memory.recall(start) ?? into(painter.frame);
    if (isSteadyEnd && memory.isSteady(start)) memory.keep(start, framed);
    return framed;
  };
  const drawn = follow(table, start, open, linksOf(table, steps));
  if (framed !== undefined && framed !== drawn) free(framed);
  return drawn;
}

export function createDrawing<P>(drawn: Drawn<P>) {
  const table = tableOf(drawn);
  return {
    free: table.free,
    /** The photo after some steps. Free it once it was read. */
    draw: (steps: readonly Step[]): P => drawSteps(table, steps),
    /** What an overlay makes of a picture, before that is laid over it. */
    drawAside: (below: P, step: Passes): P =>
      aside(
        table,
        { name: drawn.memory.name(null, "aside"), picture: below },
        step,
      ),
  };
}
