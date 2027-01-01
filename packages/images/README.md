# @shikanime-studio/images

Everything fade does to an image: parse the container, expose its fields,
mutate one in place, read EXIF, and draw it through a stack of edits on the
GPU, off the main thread.

## Layers

| Layer | Folder | What it owns |
| --- | --- | --- |
| Codec | `src/codec` | field model, decoding and encoding, RAF and ARW sensor data |
| Engine | `src/engine` | rendering: plugins, graph, demosaic, histogram, scopes |
| Reader | `src/reader` | the same boundary for thumbnails and the camera's data |
| Encoder | `src/encoder` | the same boundary for writing AVIF and JPEG XL |
| Filler | `src/filler` | the same boundary for finding what covers a removed object |
| Worker | `src/worker` | the off-thread boundary: contract, photo engine, darkroom, working copies |

State, React and the app's settings live outside the package.

## Using it

An app talks to one [Effect](https://effect.website) service, `PhotoEngine`.
Messages, ids and sessions stay behind it, and what it opens is closed with the
scope it was opened in.

```ts
// app worker file
import { serveImageWorker } from "@shikanime-studio/images/worker";
serveImageWorker();

// main thread
const engineLayer = PhotoEngine.layer(
  () =>
    new Worker(new URL("./images.worker.ts", import.meta.url), {
      type: "module",
    }),
);

const program = Effect.gen(function* () {
  const engine = yield* PhotoEngine;
  const photo = yield* engine.open({ file, mimeType }); // NoGpu, UnreadablePhoto...
  const frame = yield* photo.render({ overlays, options: { longEdge: 2000 } });
  context.drawImage(frame.bitmap, 0, 0);
}).pipe(Effect.scoped, Effect.provide(engineLayer));
```

For sliders, `photo.frames` turns a stream of drawings into a stream of frames.
It draws one at a time. When drawings come faster than that, only the newest is
drawn.
A drawing that fails comes out as a failed `Result`, and the next one is drawn.

## Rendering

A format only decides how its pixels reach the first texture. After that every
photo takes the same path:

```text
JPEG, PNG, WebP: decoded by the browser --+
                                          +-> scale -> graph of overlays -> bitmap
RAF, ARW: sensor data -> demosaic --------+
```

Shaders are TypeScript functions marked `'use gpu'`, compiled to WGSL by
[TypeGPU](https://docs.swmansion.com/TypeGPU/). They are shared by import like
any other function, and unit tests call them directly. Bundlers and Vitest need
`unplugin-typegpu`, for workers too (`worker.plugins` in Vite).

An overlay names the modules it uses, with their settings, and where it shows:

```ts
const overlay = {
  modules: { light: { exposure: 0.5 }, pixelSort: { length: 0.3 } },
  mask: {
    kind: "radial",
    x: 0.5,
    y: 0.5,
    size: 0.4,
    softness: 0.5,
    inverted: false,
  },
  opacity: 1,
};
```

| Plugin | What it does |
| --- | --- |
| `crop` | sides, straightening, quarter turns, mirroring |
| `light` | exposure, contrast, highlights, shadows, whites, blacks |
| `wheels` | lift, gamma, gain and offset, each with a hue and a brightness |
| `channels` | red, green and blue as mixes of all three |
| `curve` | tone curve through points put anywhere, for all channels or one |
| `color` | temperature, tint, vibrance, saturation, hue |
| `mixer` | hue, saturation and brightness of eight ranges of color |
| `saturation` | curves by brightness and by saturation |
| `colorTone` | tints for shadows, midtones and highlights |
| `vignette` | darker or lighter corners, following the crop |
| `whiten` | whiter eyes and teeth, and no red eyes, for a mask of people |
| `recolor` | another color for hair, clothes or irises, also a much lighter one, for a mask of people |
| `makeup` | a color laid over lips, cheeks, eyelids or eyebrows, for a mask of people |
| `face` | the shape of faces, for everyone or for the person of a mask |
| `body` | the shape of bodies, in the same way |
| `aifill` | a picture that was made for a part of the photo |
| `backdrop` | a color, a picture or a blur behind people      |
| `skin` | skin without blotches, uneven tone, shine and lines, for a mask of people |
| `fabric` | clothes and backdrops with softer creases and no moiré, for a mask of people |
| `wig` | a wig without plastic shine or loose strands, for a mask of people |
| `relight` | a lamp in front of people or behind them, and less of the light that was there |
| `noise` | noise reduction, for brightness and color apart |
| `presence` | clarity and dehaze |
| `sharpen` | sharpening, everywhere or on edges only |
| `pixelSort` | sorts runs of pixels by brightness |
| `grain` | the grain of film |

### What is remembered

A frame is not drawn from the start each time. While a slider moves, all that
comes before it in the graph stays the same, so the engine keeps the last picture
that did not change and goes on from there. That works inside a step with many
edits too, and in the branches of a split.

- A picture goes by what it is made of (`graph/memory.ts`): the photo, its frame,
  and each edit up to there. No edit has to say what it made old. Undoing goes
  back to a picture that is still there.
- `graph/drawing.ts` finds the last picture that is kept, draws the rest, and
  keeps the last one that the drawings before went through as well.
- At most 256 MB of pictures are kept, and six large ones, unless the worker is
  told otherwise: `serveImageWorker(plugins, { pictures })`. The ones that were
  not used for longest go first. An export lets go of all of them, and so does a
  graphics card without room.
- What follows the edit that changes is drawn again, as it starts from another
  picture. So the first of many heavy edits is still the slowest to change.

A drawing that says `once` keeps nothing.

### Writing a plugin

A color plugin changes a pixel from its own color. All of them are fused into
one pass, so another one costs no texture:

```ts
export const sepia = defineColorPlugin({
  id: "sepia",
  label: "Sepia",
  params: {
    amount: { label: "Amount", default: 0, min: 0, max: 1, step: 0.01 },
  },
  apply: (color, params) => {
    "use gpu";
    const toned = d.vec3f(1.1, 0.95, 0.75).mul(luma(color));
    return std.mix(color, toned, params.amount);
  },
});
```

A pass plugin (`definePassPlugin`) sees the whole image and records any GPU work
it needs. `src/engine/plugins/pixel-sort.ts` is one. Passes run after the color
plugins of their overlay. One that only looks at the few pixels around each is
shorter as an effect, such as `packages/effects/own/noise.ts`: a function from
those pixels to a color, which unit tests can call.

Distances in a pass are in pixels of the drawing, which is smaller on screen
than in an export. `scale` and `photo` say by how much, so that both look alike.
Dividing by it is never quite enough: a grain or a run of sorted pixels finer
than a pixel of the screen can't be drawn there. So passes are drawn larger
first, as [What a file will show](#what-a-file-will-show) says. One that looks
the same at any size, as it changes only what is wide, says `looksAlike` and
saves that work. `tests/e2e/any-size.spec.ts` of Fade checks it.

The engine lays what a pass draws over the picture through the mask. A pass that
has to know where that is, such as `backdrop.ts`, which must not mix people into
the backdrop, calls `mask()` for a picture of it, and says so with
`looksAtMask`. One such as `relight.ts`, which has to know where anyone is
whatever its mask, calls `people()` and says `looksAtPeople`. What a pass draws
is remembered, so it may only go by what it is given: no clock, and nothing from
an earlier drawing.

An overlay can name another `picture`, and a pass is then given that. Load it as
any photo, and say in the options of a drawing which name stands for which loaded
photo. Without it the pass is given `null`, and has to do without. A control of
the kind `picture` tells an app to offer choosing one. An added effect names its
`pictures` itself, up to `MostPictures`, and they are loaded in the same way.

A frame plugin (`defineFramePlugin`) decides which part of the photo is shown.
The lowest overlay that has one wins, and its mask and opacity do nothing. Masks
are placed on the photo, not on the frame, so a crop does not move them.

A shape plugin bends the photo around the faces (`defineFacePlugin`) or the
bodies (`defineBodyPlugin`) that were found in it. It is given one of them, in
fractions of the photo, and answers with moves (`pushMoves`, `pushBothMoves`,
`growMoves`). Its overlay's mask of people says whose, and nothing else of the
mask counts.

A patch plugin (`definePatchPlugin`) covers a part of the photo with the
`picture` of its overlay. Its `area` says where that lies, in fractions of the
photo as it was taken, or `null` for nowhere. It is laid on the photo after
healed spots and before all overlays, so everything else applies to it too, and
shows through its overlay's mask and opacity. A control of the kind `made` tells
an app that the settings come with the picture, and `slidersOf` leaves them out.

Give the list to `serveImageWorker(plugins)`. The parameters describe the
sliders, so a panel can be built from the same list; those with the same `group`
are shown together. Defaults must leave the
image alone, and a module this build does not know is skipped, not an error.

`workspace` says whether it is among the tools for color or, by default, the
effects. `controls` gives it something to drag, as data that names its
parameters: a `wheel` for a hue and an amount, a `curve` over the hues, tones or
saturation, or `points` for a curve over the tones. A control only sets those
parameters, so sliders, search and assistants know nothing of it. A wheel with a
`place`, and each point with a slider, can be moved among the tones or hues by a
parameter of its own, and is not there while that is below 0. `levelCurveOf` and
`toneCurveAt` are what a curve does at a place, to plot it. The places of points
make no sense as sliders, and `slidersOf` leaves them out. The `ground`
of either is what to show behind it: the color that each place leads to.

A parameter whose `place` is `folded` is for few photos: it is shown once it is
asked for. A parameter can have a `track`: the colors that it leads to, from its
lowest value to its highest, for its slider to show. A color plugin that would
work out the same for every pixel does it once in `prepared`, and its shader is
given that in place of the parameters.

`stage` says when it runs: `frame`, `lens`, `shape`, `patch`, `tone`, `color`,
`detail`, `effect` or `finish`, in this order (`compareStages`). Without it, a
color plugin is `color` and a pass is `effect`. The engine draws in the order of
the list it is given, so sort that when it comes from several places.

With `plugins`, a list of ids, a frame or an export is drawn as if only those
were there (`choosePlugins`). The graph can still hold settings of the others.

A pass that also says how far it looks (`reach`) can draw a part of a photo
without the rest. One that does not is given all of it.

### Effects from outside

An effect can also come as data (`AddedEffect`): its sliders, and a shader as
text. [`packages/effects`](../effects/README.md) makes those. Pass them as `added`
beside `plugins`, with a frame or an export. Nothing in them is trusted:

- Light, color, the wheels, color tone, channels, vignette, whiten, noise
  reduction, sharpening and grain are such effects too, and come with Fade
  (`plugins/made.ts`).
- `AddedEffectSchema` checks them wherever they come in.
- The shader is given what `effect-layout.ts` lists, in one bind group: the photo
  to read, the drawing to write, the sliders and the size.
- An effect can have passes, whose drawings it reads in a second bind group.
  `effect-passes.ts` says in which order they are drawn, how far they look and when
  each is let go. To the rest of the engine it is still one pass.
- `limitLoops` counts the rounds of all loops of a pixel, and ends them at 10,000.
  Passes, and the times they are drawn, share these.
- `tryEffect` draws a small picture with each slider at its start, its least and
  its most. It fails with `EffectRefused` and the words of the compiler.
- A drawing with added effects that takes more than 20 seconds, or what
  `PhotoEngine.layer(spawn, { added, again })` says, fails with `EffectTooSlow`.
  The GPU still works on it, and what comes next has to wait.

### Branches

What is drawn is a graph (`Graph`): overlays that follow each other, and splits.
The branches of a split start from the same picture and become one again. `add`
adds up what each changes, `mix` takes as much of each, `lighten` and `darken`
take the lightest or darkest. An empty branch is the picture before the split. A
branch can split again. A plain list of overlays is a graph too.

`maskOf` counts the overlays in the order they are drawn (`overlaysOf`).

### Masks

A mask is a gradient (`linear`, `radial`) or painted by hand (`brush`). A radial
one is a circle, unless `stretch` and `angle` make it an ellipse. A brush has
strokes that paint or erase, kept as points and drawn on a texture as large as
the photo, up to 4096 pixels. A stroke that grows is added to what is there.
With `maskOf`, a frame shows the mask of one overlay as a red veil.

A mask of `people` covers what the photo shows there: `parts` of one `person`, or
of everyone with `null`. The engine does not look for them. Tell it who was
found, as maps that `packages/people` makes (`FoundPeople`):

```ts
yield* photo.setPeople(found);
```

Until then such an overlay does nothing, inverted or not. The maps are much
smaller than a photo, so the mask follows the edges that the photo itself has
(`passes/people.ts`): each place takes after those around it with its color.

A mask of the backdrop, of hair, or of all of someone, is finer still
(`passes/cut-out.ts`). Near its edge, a place is as much of the person as there
is of their color in it, which finds single hairs. Where the person and the
backdrop have the same color, it stays with the map.

Eyes and lips are too small for that. They are `outlines`, closed lines that are
drawn as finely as the mask is, except where hair or clothes are in front.

An overlay can also have a `range` (`ColorRange`): hues, saturations and
brightnesses. Of what the mask covers, it then changes those colors only, as they
are before the overlay. `rangeOf(colors)` is the range around some colors, and
`inputOf(graph, place)` draws what an overlay is given, to pick them from. With
`maskOf`, what is in the range stays in color and the rest turns gray.

### Spots

An overlay can also have `spots`: places of the photo that are covered with
another one, before any plugin runs. The colors are bent to meet those around
the spot, or copied as they are (`clone`). The mask does not apply to them.

A spot with a `fill` is a removed object. It is covered with many small squares,
each copied from its own place of the photo. `ObjectFiller`, from
`@shikanime-studio/images/filler`, finds them in a worker of its own:

```ts
const drawn = await photo.render({
  overlays: [healed],
  options: { longEdge, view: viewFor(shape, photo), once: true },
});
const cells = yield* filler.fill(drawn.bitmap, marksFor(shape, spots, drawn));
const spot = { ...shape, clone: true, fromX, fromY, fill: fillOf(cells, drawn) };
```

`marksFor` says what the hole is, and which healed places not to copy from. The
search is `src/engine/fill`: it needs no GPU and no model. It fails with
`NothingAround` when no whole square around the hole is known.

### Bends

An overlay can also have `reshape`: strokes that push what is under them along
(`push`), or make it larger or smaller (`grow`, `shrink`). They bend the photo
itself, whatever the mask, and each is painted on what the ones before it made.

`framingOf` takes them in, after what shape plugins do to who is in the photo.
So `photoUvOf` says which place of the photo is seen somewhere in the frame, and
`frameUvOf` where a place of the photo is seen, with the crop, the lens and the
bends. No stroke folds or tears the photo, or takes its edges out of the frame.

### Drawing a part

`photo.render({ overlays, options: { longEdge, view } })` draws only `view`: a
rectangle of the photo as it is at `view.scale`, where 1 is full size. It is the
same as that part of the whole, since what the effects need around it is drawn
too. The frame says what it shows (`area`, in a drawing of `whole` pixels).

### What a file will show

With `finest`, a drawing for the screen shows what the file looks like from
afar. While an effect goes by pixels, the photo is drawn at its own size, or
with `finest` pixels on its longest side if that is less, and each pixel that is
shown is the average of those it covers (`engine/fine.ts`).

- It is done in bands of `bandPixels`, 4 million unless the worker is told
  otherwise, so that it fits in the memory of a phone. Other drawings get their
  turn between two bands.
- `photo.frames` stays quick while the edits change: it draws no larger than is
  shown, and that frame `isRough`. The one a file will show follows once nothing
  newer has come for `patience.rest`, 150 ms.
- An effect that only changes colors is drawn at the size that is shown, on a
  photo that is made smaller in the same way (`engine/passes/shrink.ts`). So it
  stays the same when an effect that goes by pixels is added. Strong contrast
  still differs from the file by two or three levels of 255 on average, and by
  more in fine detail that it turns black or white.
- `within` takes the room there is, and the photo is drawn to fit in it. A
  browser that scales a picture itself makes a fine pattern of it.

### Scopes

With `scopes: ["waveform", "vectorscope"]` a frame also says where its colors
are: how often each level occurs in each column, and how often each hue and
strength does. They are counted on the GPU, on what is drawn. `chromaAt` finds a
color on the vectorscope.

### Exporting

`photo.export(overlays, options)` draws at full size, or as large as `longEdge`
says, and answers with a file, sharpened if asked. What each format can hold is
in `output/formats.ts`, and `settleOptions` makes of any options what the format
can do:

| Format  | Bits                          | Colors                                             | Above white                        |
| ------- | ----------------------------- | -------------------------------------------------- | ---------------------------------- |
| JPEG    | 8                             | sRGB, Display P3, Adobe RGB                        | a gain map beside a usual photo    |
| JPEG XL | 8 to 16, also without loss    | those, Rec. 2020 and ProPhoto RGB                  | PQ, 10 to 16 bits                  |
| AVIF    | 8, 10, 12                     | sRGB, Display P3, Rec. 2020                        | PQ, 10 or 12 bits                  |
| TIFF    | 8, 16, without loss           | sRGB, Display P3, Adobe RGB, Rec. 2020, ProPhoto RGB | linear light, 32 bits            |
| PNG     | 8, 16, without loss           | the same                                           | PQ, 16 bits                        |
| WebP    | 8                             | sRGB                                               | none                               |

The picture is edited as fractions, which don't end at white or at the colors of
sRGB. `engine/passes/deliver.ts` turns them into the numbers of the file on the
GPU, and they are read back some rows at a time (`Drawing`), so nothing goes
through a canvas and its 8 bits. JPEG and WebP are the exception: the browser
encodes them. White is 203 nits where a file counts in nits.

[`encoders`](../encoders) has the programs for JPEG XL and AVIF, which are only
fetched for the first such export. PNG, TIFF, color profiles and gain maps are
written here.

With `layers: "steps"` a TIFF also has every step of the graph as a layer, for
other programs. The standard has no layers, so they are where Photoshop keeps
them (tag 37724, `output/photoshop.ts`), as its specification says. `layersOf`
decides what the layers are: a step with a mask is drawn at full strength and has
that mask, and any other is the photo with all steps up to there. Laid on each
other they are the finished photo, but for what is brighter than white: the
engine goes on with that, and a layer can't hold it. That is also why a file in
HDR has none. `named` gives the names. Each layer is drawn, read and let go
before the next, and a file ends at 4 GB.

With `watermark`, a text or a picture is laid on the finished photo, at a side,
in a corner or in the middle. Its `size`, the share of the photo that it may
fill, and its `margin` go by the photo, so it looks the same in every size.
`output/watermark.ts` says where it lies, and `openWatermark` draws it, also for
a page that shows it beforehand. In a TIFF with layers it is the one on top.

`packet` puts XMP in a TIFF, as the last part of the file. `xmpOfTiff` reads it
again and `changeTiffNotes` changes it, both without the picture
(`codec/marks/tiff-notes.ts`). They take the file for one from outside: they open
only the first directory and the packet, check where each says it is, and fail
with `NotesDamaged`. `smallTiff` makes a TIFF of a small picture, for notes on a
photo that has no edits yet.

`readDetails` reads what a photo says in words, and when and where it was taken
(`codec/details`). `putDetailsInPhoto` and `putDetailsInPacket` tell which bytes
to change for other ones. A photo may be a JPEG, PNG, WebP, TIFF, HEIC, HEIF or
AVIF (`codec/containers`). It fails with `NotesDamaged` for one that is not as
its standard says, for a film, and for every RAW, also one that calls itself a
TIFF. It reads the new file before it answers, and checks that the picture in a
TIFF or HEIC is the same. An empty one is said to be none, and one that is left
out stays as it is.

Every format gets the camera, lens and exposure of the original, or as much of
them as `notes` says, and how many pixels go to an inch. `details` goes in the
place of its own title, author and date, in EXIF and in XMP. The location is there
only for `place`, and only the one in `details`. The rest of its EXIF is left out:
its thumbnail would show what a crop removed.

### Demosaic

Works on X-Trans and Bayer. Green is completed first, along edges; red and blue
follow from their difference to green; a median takes out specks of color. White
balance and black level come from the file, and the color matrix from a table by
camera model.

Sensor data is read however the camera stores it:

| File | Read | Shown by its JPEG |
| --- | --- | --- |
| RAF (Fujifilm) | plain, packed, compressed without and with loss | SuperCCD, whose pixels sit on diagonals |
| ARW (Sony) | plain, 12 bits, compressed, compressed without loss | cameras before 2010, the small and medium sizes that hold colors, and "Compressed HQ" |

A sensor larger than the GPU's textures or memory is shown by the JPEG too.
`openRawImage` picks the reader by media type. Each of them ends in the same
`SensorImage`, so nothing after it knows the camera.

What a camera says of its lens (distortion, color fringes and less light in the
corners) becomes a `LensProfile`, which the lens plugin undoes. The color
matrices are those of LibRaw and, for the newest cameras, of RawSpeed.

### Damaged files

Nothing in a file is trusted. `readDirectory` in `src/codec/tiff-directory.ts`
names every tag that leads out of the file. A reader refuses sensor data that is
cut off, that has more bits than it should, or whose bits do not end where the
data does. It also refuses a black level or a white balance that no camera would
write. Sizes are compared with the data before memory is taken for them.

`photo.shortfall` says when a photo is shown with less than its file holds:
`damaged`, `unknown` (a way to store pixels that is not known here) and `large`
stand for the camera's JPEG. With `lens`, only the correction is left out,
because it makes no sense.

Plain and compressed Sony files have no checksum, so a few wrong pixels in the
middle of one can't be told from a photo.

## Worker

`contract.ts` is an Effect RPC group: every request, its answer and the errors
it can fail with, as schemas. Page and worker are both typed from it, and an
error arrives as the class it was thrown as (`src/errors.ts`). Files and handles
cross by reference, and frames are moved, not copied.

| Service | What it owns |
| --- | --- |
| `Gpu` | starting an engine on a device, which tests replace |
| `Darkroom` | the engine, and the photos on it |
| `Workspace` | working copies, one scope and one lock each |
| `PrivateFiles` | the browser's private file system, which tests replace |

Two workers of their own keep others from waiting for this one:

- `PhotoReader` (`@shikanime-studio/images/reader`) makes thumbnails and reads
  EXIF. A dozen thumbnails kept a frame waiting for two seconds.
- `PictureEncoder` (`@shikanime-studio/images/encoder`) writes AVIF and JPEG XL,
  which takes seconds. The image worker starts it, when it is told how:
  `serveImageWorker(plugins, { spawnEncoder })`. Without that it encodes itself.

When the device is lost, everything that was on it is let go. The next `render`
starts a new one and loads the photo again.

## Effect at the type level

The closed unions are `Data.TaggedEnum` rather than hand-written unions, so the
constructors and the `$is` guards ship with the type and a new variant cannot be
added without every match site seeing it:

```ts
export type Plan = Data.TaggedEnum<{
  ok: { readonly planned: Planned };
  unknownField: { readonly id: string };
  outOfRange: { readonly id: string; readonly value: number };
  needsRelocation: { readonly id: string; readonly required: number };
}>;
export const Plan = Data.taggedEnum<Plan>();
```

`plan(...)` returns `Plan.ok(...)` / `Plan.needsRelocation(...)`, and the
narrowing reads as `Mutation.$is("number")(mutation)`. The tagged objects are
still plain `{ _tag, ... }` values, so callers can keep constructing and
comparing them literally — the ADT adds structure, not a new wire format.

The worker boundary decodes with `Schema`, because a `postMessage` payload is
untrusted. That is the one place a runtime check belongs; the rest of the
package trusts its own types.

## Reading and mutating

```ts
import {
  analyzeRafHeader,
  apply,
  plan,
  read,
  validate,
} from "@shikanime-studio/images";

const analysis = analyzeRafHeader(view); // what lives where
validate(analysis); // invariants: [] means safe to write

const result = plan(analysis, {
  _tag: "number",
  id: "jpegImageLength",
  value: 128,
}); // pure: bytes to write, buffer untouched

if (result._tag === "ok") {
  apply(view, result.planned); // writes only the planned ranges
}
```

A same-width write returns the **same** analysis instance: the descriptor is
already in sync. A value longer than its reservation is reported as
`needsRelocation` — never truncated.

## Editing a file like a `DataView`

`FileDataView` has every getter and setter of the native `DataView`, with the
same arguments, defaults and `RangeError`s, over a file instead of a buffer.
Each call touches only the bytes it names. An analyze step feeds it a map, and
fields can then be read and written by name:

```ts
const view = new FileDataView(await handle.createSyncAccessHandle());
view.getUint16(0); // 0xffd8, two bytes read
view.setAnalysis(analyze(view, "image/jpeg"));

view.getField("model"); // "X-T4"
view.setField("model", "X-T5"); // writes that value's bytes, nothing else
view.dirty; // the ranges a save has to copy
```

`analyze` maps JPEG, TIFF, RAF and ARW. It only maps tags the file already has.

## Working copies

A browser cannot patch a file the user picked: its writable stream works on a
temporary copy of the whole file. So the worker edits a private copy in the
origin private file system, where a write does land at its offset:

```ts
const program = Effect.gen(function* () {
  const engine = yield* PhotoEngine;
  const copy = yield* engine.edit({ file, mimeType });
  yield* copy.setField("model", "X-T5"); // writes that value's bytes
  yield* copy.save(fileHandle);
}).pipe(Effect.scoped); // edits that were not saved wait for the next visit
```

- The photo changes only on `save`, which sends the changed ranges. The browser
  still rewrites the file behind that call. Ask for write permission first, from
  the main thread.
- `save` fails with `PhotoChanged`, and writes nothing, when the photo changed
  since it was opened.
- Unsaved edits are recorded as values. After a crash they are replayed on a
  new copy, so a half-finished move never reaches the photo.
- Flushes to disk are debounced by 250 ms.
- `discard` forgets the unsaved edits when the scope closes.

## Growing a value

A value wider than its reservation cannot be written in place, and truncating it
would silently corrupt the file. The descriptor says where it may go: a field
names its `segment`, and a segment says whether it is `growable`.

```ts
const result = plan(analysis, {
  _tag: "ascii",
  id: "artist",
  value: "A much longer name",
});
if (result._tag === "relocated") {
  const next = applyRelocation(view, result.relocated); // new bytes, input untouched
  // result.relocated.analysis carries the shifted offsets
}
```

Relocation cuts the old reservation, appends the value at its segment's end, and
shifts every later field and segment by the difference. The segment's
`lengthField` is patched in the same plan. `applyRelocation` returns a new
buffer because the length changed; the `ok` path still writes into yours.

An EXIF value is different: its entry stores a pointer and a count. The value is
appended to the segment with a little room to spare, the entry is repointed, and
the old bytes stay behind unused. Cutting them would shift maker notes whose
offsets are not mapped.

A field with no segment, or in a segment that cannot grow, still answers
`needsRelocation`. Guessing a location would produce a file that parses and
lies.

## Reading a file

```ts
const program = Effect.gen(function* () {
  const view = yield* createImageDataView({ mimeType, file });
  return view?.getExif()?.getTagEntries() ?? [];
});
```

`ImageSource` is deliberately two members: a MIME type and the file. A directory
handle, a drag-and-drop item or a fetched blob all adapt to it in one line.

## Adding an image format

1. Parse the header once and return an `Analysis` (see `src/codec/raf/raf-header.ts`).
2. Declare every length-bearing container as a `Segment` with `lengthField`, and
   every checksum as `checksum`, even before those paths are implemented.
3. Keep relative offsets (TIFF/EXIF) relative: store the base in the segment and
   resolve at write time.
4. Add the container to `PhotoFormat` — the union is the scope of the package.

## What is not here yet

- Adding a tag the file does not have.
- Growing a value in a RAF or an ARW, which would move the sensor data.
- Writing PNG and WebP, which need checksums and chunk sizes recomputed.
- Sony's small and medium RAW, and its "Compressed HQ".
- Exporting an edited photo at full size.
