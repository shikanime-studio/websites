import type { TgpuRoot } from "typegpu";
import type { PictureLimits } from "../usual";
import type { Chosen } from "./chosen-plugins";
import type { Painter } from "./graph/drawing";
import type { DrawnLayer } from "./graph/layers";
import type { Overlay } from "./graph/overlay";
import type { Area } from "./part";
import type { Framing, Size } from "./passes/framing";
import type { PatchedPhoto } from "./passes/patch";
import type { PassPlugin, RenderPlugin, WorkingTexture } from "./plugin";
import type { LoadedPhoto } from "./render-engine";
import { createDrawing } from "./graph/drawing";
import { overlaysOf } from "./graph/graph";
import { createIdentities, noMemory } from "./graph/memory";
import { PhotoParts } from "./graph/people";
import { planSteps } from "./graph/plan";
import { lazily } from "./lazily";
import { partOf } from "./part";
import { blendAt, createBlendStage } from "./passes/blend";
import { createDevelopStage } from "./passes/develop";
import { framingOf } from "./passes/framing";
import { createIntakeStage } from "./passes/intake";
import { createPatchStage, patchesOf } from "./passes/patch";
import { createReshapeStage } from "./passes/reshape";
import { isActive } from "./plugin";
import { createPictureMemory, createTexturePool } from "./working-textures";

/** Drawing a graph over a photo, on the GPU. */

/** Where a drawing is in the frame, and how large all of it would be. */
export interface Placement {
  readonly frame: Framing;
  readonly whole: Size;
  readonly area: Area;
  readonly scale: number;
  readonly drawnPhoto: Size;
}

/** What is drawn. */
export interface Subject {
  readonly photo: LoadedPhoto;
  readonly chosen: Chosen;
  readonly placement: Placement;
}

/** A plugin is made ready for the GPU once, however often it draws. */
function createPasses(root: TgpuRoot) {
  const passes = new WeakMap<PassPlugin, ReturnType<PassPlugin["create"]>>();
  return (plugin: PassPlugin) => {
    const known = passes.get(plugin);
    if (known) return known;
    const created = plugin.create(root);
    passes.set(plugin, created);
    return created;
  };
}

/** What draws each kind of step, and the textures that they draw in. */
export function createStages(
  root: TgpuRoot,
  installed: readonly RenderPlugin[],
  pictures: PictureLimits,
) {
  const reshape = createReshapeStage(root);
  return {
    reshape,
    intake: createIntakeStage(root, reshape),
    develop: createDevelopStage(root, installed, reshape),
    patch: lazily(() => createPatchStage(root, reshape)),
    blend: lazily(() => createBlendStage(root)),
    passOf: createPasses(root),
    pool: createTexturePool(root, pictures),
    memory: createPictureMemory(pictures),
    identityOf: createIdentities(),
  };
}

export type Stages = ReturnType<typeof createStages>;

/** An overlay that does nothing, to draw where people are. */
const everyone: Overlay = {
  modules: {},
  mask: {
    kind: "people",
    person: null,
    parts: PhotoParts.filter((part) => part !== "backdrop"),
    inverted: false,
  },
  opacity: 1,
};

/** Who looks at people gets a mask of them that no overlay has. */
function withPeople({ graph, plugins }: Chosen): readonly Overlay[] {
  const overlays = overlaysOf(graph);
  const isAmongPeople = plugins.some(
    (plugin) =>
      plugin.kind === "pass" &&
      plugin.looksAtPeople &&
      overlays.some(({ modules }) => isActive(plugin, modules)),
  );
  return isAmongPeople ? [...overlays, everyone] : overlays;
}

/** Aims all stages at what is drawn, and answers with the part of the frame. */
function aim({ reshape, develop }: Stages, subject: Subject): Framing {
  const { photo, chosen, placement } = subject;
  const { frame, whole, area } = placement;
  const framing = partOf(frame, area, whole);
  reshape.update(frame.bent, photo);
  develop.setFraming(framing, photo, area.width, {
    left: area.left / whole.width,
    top: area.top / whole.height,
    width: area.width / whole.width,
    height: area.height / whole.height,
  });
  develop.setOverlays(withPeople(chosen), photo);
  return framing;
}

const spotsIn = ({ graph }: Chosen) =>
  overlaysOf(graph).flatMap(({ spots = [] }) => spots);

const pictureIn =
  ({ pictures }: LoadedPhoto) =>
  (id = "") =>
    pictures?.get(id) ?? null;

/** The parts of the photo that a picture covers, with what is loaded of those. */
function patchesIn({ photo, chosen: { graph, plugins } }: Subject) {
  const overlays = overlaysOf(graph);
  const pictureOf = pictureIn(photo);
  return patchesOf(overlays, plugins).flatMap(({ index, area }) => {
    const overlay = overlays[index]!;
    const picture = pictureOf(overlay.picture);
    return picture ? [{ index, area, picture, overlay }] : [];
  });
}

/** The photo with parts of it covered, each through its own mask. */
function patched(
  { pool, develop, patch }: Stages,
  patches: ReturnType<typeof patchesIn>,
  drawn: PatchedPhoto,
  photo: Painter<WorkingTexture>["frame"],
): Painter<WorkingTexture>["frame"] {
  return (output) => {
    let below = pool.take();
    photo(below);
    for (const [at, { index, area, picture }] of patches.entries()) {
      const covered = pool.take();
      const next = at === patches.length - 1 ? output : pool.take();
      patch()(drawn, area, picture, { below, output: covered });
      develop.composite(below, covered, next, index);
      [below, covered].forEach(pool.release);
      below = next;
    }
  };
}

/** What a plugin asks for has to be in its declaration, or it may not be there. */
function declared<A>(
  isDeclared: boolean | undefined,
  id: string,
  what: string,
) {
  return (get: () => A) => (): A => {
    if (isDeclared) return get();
    throw new Error(`${id} does not say that it looks at ${what}`);
  };
}

/** Runs the plugins that draw by themselves. */
function passWith(
  { passOf }: Stages,
  { photo, chosen, placement }: Subject,
): Painter<WorkingTexture>["pass"] {
  const { area, whole, scale, drawnPhoto } = placement;
  const overlays = overlaysOf(chosen.graph);
  const pictureOf = pictureIn(photo);
  return ({ plugin, index, mask, people, ...drawn }) => {
    const { id, looksAtMask, looksAtPeople } = plugin;
    passOf(plugin)({
      ...drawn,
      ...{ width: area.width, height: area.height },
      ...{ photo: drawnPhoto, frame: whole, scale },
      mask: declared<WorkingTexture>(looksAtMask, id, "masks")(mask),
      people: declared<WorkingTexture>(looksAtPeople, id, "people")(people),
      picture: pictureOf(overlays[index]!.picture),
      pictureOf,
      origin: { x: area.left, y: area.top },
    });
  };
}

/** What draws the steps of a graph, once all stages are aimed at it. */
function painterOf(
  stages: Stages,
  subject: Subject,
  framing: Framing,
): Painter<WorkingTexture> {
  const { pool, develop, intake, blend } = stages;
  const { photo, chosen, placement } = subject;
  const { width } = placement.area;
  const spots = spotsIn(chosen);
  const peopleAt = overlaysOf(chosen.graph).length;
  const patches = patchesIn(subject);
  const intoFrame = (output: WorkingTexture) =>
    intake(output, { photo, framing, width, spots });
  const drawn = { framing, photo, drawnWidth: width };
  return {
    ...{ take: pool.take, release: pool.release },
    frame:
      patches.length > 0
        ? patched(stages, patches, drawn, intoFrame)
        : intoFrame,
    color: develop.draw,
    cover: develop.cover,
    composite: develop.composite,
    people: (below, output) => develop.cover(below, output, peopleAt),
    pass: passWith(stages, subject),
    blend: ({ branches, blend: mode, opacity }, place, pictures, output) =>
      blend()(blendAt(mode, opacity, place, branches.length), pictures, output),
  };
}

/** What the photo under all steps goes by, while pictures of them are kept. */
function nameOfPhoto({ identityOf }: Stages, subject: Subject): string {
  const { photo, chosen, placement } = subject;
  const { frame, whole, area, scale } = placement;
  return JSON.stringify([
    identityOf(photo.view),
    photo.people ? identityOf(photo.people) : null,
    ...[frame, whole, area, scale, spotsIn(chosen)],
    ...patchesIn(subject).map(
      ({ area, picture, overlay: { mask, range, opacity } }) => [
        ...[area, identityOf(picture.view), mask, range, opacity],
      ],
    ),
  ]);
}

/** Readies the GPU for a drawing, and answers with what draws its steps. */
function begin(stages: Stages, subject: Subject, isKept: boolean) {
  const { memory, identityOf } = stages;
  const { photo, chosen } = subject;
  const painter = painterOf(stages, subject, aim(stages, subject));
  const pictureOf = pictureIn(photo);
  if (isKept) memory.begin(photo.view);
  return createDrawing({
    ...{ painter, identityOf, plugins: chosen.plugins },
    overlays: overlaysOf(chosen.graph),
    memory: isKept ? memory : noMemory<WorkingTexture>(),
    photo: nameOfPhoto(stages, subject),
    pictureOf: (id) => {
      const picture = pictureOf(id);
      return picture && identityOf(picture.view);
    },
  });
}

/**
 * All of a graph. What stays the same is kept for the next drawing of it, and
 * may be what this answers with: give it back with `free`.
 */
export function draw(stages: Stages, subject: Subject, isKept = false) {
  const { graph, plugins } = subject.chosen;
  const drawing = begin(stages, subject, isKept);
  const picture = drawing.draw(planSteps(graph, plugins));
  return { picture, free: () => drawing.free(picture) };
}

/** The last overlay of a graph at full strength, and what its mask covers. */
function drawApart(stages: Stages, subject: Subject) {
  const { pool, develop } = stages;
  const { graph, plugins } = subject.chosen;
  const drawing = begin(stages, subject, false);
  const before = graph.slice(0, -1);
  const index = overlaysOf(before).length;
  const below = drawing.draw(planSteps(before, plugins));
  const [step] = planSteps(graph.slice(-1), plugins, index);
  const colored = () => {
    const picture = pool.take();
    develop.draw(below, picture, index, index + 1, false);
    return picture;
  };
  const picture =
    step?.kind === "passes" ? drawing.drawAside(below, step) : colored();
  const mask = pool.take();
  develop.cover(below, mask, index);
  drawing.free(below);
  return { picture, mask };
}

/** The steps up to a layer, in the frame of all. */
export function drawLayer(
  stages: Stages,
  { photo, chosen: { graph, plugins }, placement }: Subject,
  { upTo, kind }: DrawnLayer,
) {
  const chosen = { graph: graph.slice(0, upTo), plugins };
  // Bent by these steps alone, but as large and in the same place.
  const { size, x, y, center, lens } = placement.frame;
  const own = framingOf(chosen.graph, plugins, photo);
  const frame = { ...own, ...{ size, x, y, center, lens } };
  const subject = { photo, chosen, placement: { ...placement, frame } };
  if (kind === "part") return drawApart(stages, subject);
  return { picture: draw(stages, subject).picture, mask: null };
}
