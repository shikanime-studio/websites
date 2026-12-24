# @shikanime-studio/images

Everything fade does to an image: parse the container, expose its fields,
mutate one in place, read EXIF, and draw it through a stack of edits on the
GPU, off the main thread.

## Layers

| Layer | Folder | What it owns |
| --- | --- | --- |
| Codec | `src/codec` | field model, decoding and encoding, RAF sensor data |
| Engine | `src/engine` | rendering: plugins, overlays, demosaic, histogram |
| Worker | `src/worker` | the off-thread boundary: client, protocol, darkroom, working copies |

State, React and the app's settings live outside the package.

## Using it

An app talks to one object. Messages, ids and sessions stay behind it.

```ts
// app worker file
import { serveImageWorker } from "@shikanime-studio/images/worker";
serveImageWorker(globalThis as never);

// main thread
const engine = createPhotoEngine(
  new Worker(new URL("./images.worker.ts", import.meta.url), {
    type: "module",
  }),
);
const photo = await engine.open(file, mimeType); // null without WebGPU
const frame = await photo.render(overlays, { longEdge: 2000 });
if (frame) context.drawImage(frame.bitmap, 0, 0);

await photo.setField("artist", "Me"); // metadata, in a working copy
await photo.save(fileHandle);
await photo.close();
```

`render` draws one frame at a time. When sliders move faster than that, only the
newest call is drawn, and those it replaced answer `null`.

## Rendering

A format only decides how its pixels reach the first texture. After that every
photo takes the same path:

```text
JPEG, PNG, WebP: decoded by the browser --+
                                          +-> scale -> overlays -> bitmap
RAF: sensor data -> demosaic -------------+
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
plugins of their overlay.

Give the list to `serveImageWorker(scope, plugins)`. The parameters describe the
sliders, so a panel can be built from the same list. Defaults must leave the
image alone, and a module this build does not know is skipped, not an error.

### Demosaic

Works on X-Trans and Bayer. Green is completed first, along edges; red and blue
follow from their difference to green; a median takes out specks of color. White
balance and black level come from the file, and the color matrix from a table by
camera model.

Sensor data is read whether pixels take two bytes each or are packed. A RAF
shows the JPEG the camera embedded when its data is compressed (lossless
included), when its pixels sit on diagonals (SuperCCD), or when the sensor is
larger than the GPU's textures or memory.

## Worker

`createPhotoEngine` is built on a smaller client, `createImageWorkerClient`,
whose `run(kind, input)` is typed per task. Each call carries an id, so
concurrent asks cannot resolve each other. A worker error rejects everything in
flight rather than leaving promises pending.

The worker owns the GPU device. When the device is lost, the next `render`
starts a new one and loads the photo again.

`handleImageRequest` answers `exif` and `preview` without a worker too, for SSR
and tests.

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

The worker boundary decodes with `Schema`: a `postMessage` payload is untrusted,
so `handleImageRequest` runs `Schema.decodeUnknownOption` before touching it and
rejects anything that is not a known request. That is the one place a runtime
check belongs; the rest of the package trusts its own types.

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

`analyze` maps JPEG, TIFF and RAF. It only maps tags the file already has.

## Working copies

A browser cannot patch a file the user picked: its writable stream works on a
temporary copy of the whole file. So the worker edits a private copy in the
origin private file system, where a write does land at its offset:

```ts
const { session, fields } = await client.run("open", { file, mimeType });
await client.run("edit", { session, id: "model", value: "X-T5" });
await client.run("save", { session, target: fileHandle });
await client.run("close", { session });
```

- The photo changes only on `save`, which sends the changed ranges. The browser
  still rewrites the file behind that call. Ask for write permission first, from
  the main thread.
- `save` answers `conflict`, and writes nothing, when the photo changed since it
  was opened.
- Unsaved edits are recorded as values. After a crash they are replayed on a
  new copy, so a half-finished move never reaches the photo.
- Flushes to disk are debounced, by 250 ms unless `flushDelay` says otherwise.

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
const view = await createImageDataView({ mimeType, getFile });
const exif = view?.getExif()?.getTagEntries() ?? [];
```

`ImageSource` is deliberately two members: a MIME type and a way to get the
`File`. A directory handle, a drag-and-drop item or a fetch wrapper all adapt to
it in one line.

## Adding an image format

1. Parse the header once and return an `Analysis` (see `src/raf-header.ts`).
2. Declare every length-bearing container as a `Segment` with `lengthField`, and
   every checksum as `checksum`, even before those paths are implemented.
3. Keep relative offsets (TIFF/EXIF) relative: store the base in the segment and
   resolve at write time.
4. Add the container to `PhotoFormat` — the union is the scope of the package.

## What is not here yet

- Adding a tag the file does not have.
- Growing a value in a RAF, which would move the sensor data.
- Writing PNG and WebP, which need checksums and chunk sizes recomputed.
- Compressed RAF sensor data.
- Exporting an edited photo at full size.
