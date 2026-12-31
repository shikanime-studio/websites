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
  /** Tells plugins of one name apart, and pictures that overlays name. */
  readonly identityOf: (plugin: PassPlugin) => number;
  readonly pictureOf: (overlay: Overlay) => number | null;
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

export function createDrawing<P>({
  painter,
  memory,
  overlays,
  plugins,
  photo,
  identityOf,
  pictureOf,
}: Drawn<P>) {
  const colorPlugins = plugins.filter(
    (plugin): plugin is ColorPlugin => plugin.kind === "color",
  );
  const free = (picture: P) => {
    if (!memory.holds(picture)) painter.release(picture);
  };
  const into = (draw: (output: P) => void): P => {
    const output = painter.take();
    draw(output);
    return output;
  };

  const colorsOf = ({ modules }: Overlay) =>
    colorPlugins
      .filter((plugin) => isActive(plugin, modules))
      .map((plugin) => [plugin.id, paramValues(plugin, modules)]);
  const colorMade = (index: number, where: ReturnType<typeof whereOf>) =>
    JSON.stringify(["color", colorsOf(overlays[index]!), where]);
  const passMade = (index: number, plugin: PassPlugin) => {
    const overlay = overlays[index]!;
    return [
      ...[identityOf(plugin), paramValues(plugin, overlay.modules)],
      ...[pictureOf(overlay), plugin.looksAtMask ? whereOf(overlay) : null],
    ];
  };

  /**
   * Does one thing after the other, from the last picture that is kept. `open`
   * gives the one to start from, and is told whether it is the last that stayed
   * the same. The caller frees that one.
   */
  function follow(
    start: PictureName,
    open: (isSteadyEnd: boolean) => P,
    links: ReadonlyArray<Link<P>>,
  ): P {
    const names: PictureName[] = [];
    for (const { made } of links) {
      names.push(memory.name(names.at(-1) ?? start, made));
    }
    let at = names.length;
    let known: P | undefined;
    while (at > 0 && known === undefined) {
      known = memory.recall(names[at - 1]!);
      if (known === undefined) at--;
    }
    const steady = names.map(memory.isSteady).lastIndexOf(true) + 1;
    const first = known ?? open(steady === 0);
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

  /** Draws an overlay at full strength, wherever its mask is. */
  function aside(
    below: Named<P>,
    { index, plugins: passes }: Extract<Step, { kind: "passes" }>,
  ): P {
    let covered: P | undefined;
    let peopled: P | undefined;
    const mask = () =>
      (covered ??= into((output) =>
        painter.cover(below.picture, output, index),
      ));
    const people = () =>
      (peopled ??= into((output) => painter.people(below.picture, output)));
    const colors: Array<Link<P>> =
      colorsOf(overlays[index]!).length === 0
        ? []
        : [
            {
              made: colorMade(index, whereOf(Everywhere)),
              draw: ({ picture }) =>
                into((output) =>
                  painter.color(picture, output, index, index + 1, false),
                ),
            },
          ];
    const drawn = follow(below.name, () => below.picture, [
      ...colors,
      ...passes.map((plugin) => ({
        made: JSON.stringify([
          ...["pass", passMade(index, plugin)],
          // Its mask can go by the colors of what is below all of these.
          plugin.looksAtMask ? below.name : null,
        ]),
        draw: ({ picture: input }: Named<P>) =>
          into((output) =>
            painter.pass({
              ...{ plugin, index, input, output, mask, people },
              params: paramValues(plugin, overlays[index]!.modules),
            }),
          ),
      })),
    ]);
    if (covered !== undefined) free(covered);
    if (peopled !== undefined) free(peopled);
    return drawn;
  }

  /** Draws every branch from the same picture. */
  function split(source: Named<P>, step: Extract<Step, { kind: "split" }>): P {
    let blended = source.picture;
    for (const [place, steps] of step.branches.entries()) {
      const branch = follow(source.name, () => source.picture, linksOf(steps));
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

  function linksOf(steps: readonly Step[]): Array<Link<P>> {
    return steps.flatMap((step): Array<Link<P>> => {
      if (step.kind === "split") {
        const branches = step.branches.map(
          (branch) =>
            `[${linksOf(branch)
              .map(({ made }) => made)
              .join()}]`,
        );
        const made = `["${step.blend}",${step.opacity},${branches.join()}]`;
        return [{ made, draw: (source) => split(source, step) }];
      }
      if (step.kind === "color") {
        const { from, to } = step;
        return Array.from({ length: to - from }, (_, i) => ({
          made: colorMade(from + i, whereOf(overlays[from + i]!)),
          color: from + i,
          draw: ({ picture }, end) =>
            into((output) =>
              painter.color(picture, output, from + i, end, true),
            ),
        }));
      }
      const { index, plugins: passes } = step;
      const overlay = overlays[index]!;
      return [
        {
          made: JSON.stringify([
            ...["passes", whereOf(overlay), colorsOf(overlay)],
            ...passes.map((plugin) => passMade(index, plugin)),
          ]),
          draw: (below) => {
            const drawn = aside(below, step);
            if (isEverywhere(overlay)) return drawn;
            const output = into((output) =>
              painter.composite(below.picture, drawn, output, index),
            );
            free(drawn);
            return output;
          },
        },
      ];
    });
  }

  return {
    free,
    /** The photo after some steps. Free it once it was read. */
    draw(steps: readonly Step[]): P {
      const start = memory.name(null, photo);
      let framed: P | undefined;
      const open = (isSteadyEnd: boolean) => {
        framed = memory.recall(start) ?? into(painter.frame);
        if (isSteadyEnd && memory.isSteady(start)) memory.keep(start, framed);
        return framed;
      };
      const drawn = follow(start, open, linksOf(steps));
      if (framed !== undefined && framed !== drawn) free(framed);
      return drawn;
    },
    /** What an overlay makes of a picture, before that is laid over it. */
    drawAside: (below: P, step: Extract<Step, { kind: "passes" }>): P =>
      aside({ name: memory.name(null, "aside"), picture: below }, step),
  };
}
