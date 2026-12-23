# @shikanime-studio/images

Everything fade does to an image short of drawing it on screen: parse the
container, expose its fields, mutate one in place, read EXIF, demosaic RAF,
render a thumbnail, compute a histogram, and build the WebGPU pipelines that
do it.

The codec and render layers are pure functions and data: the caller decides
when a pipeline is built, cached or dropped. Only the worker holds state, in the
form of open working copies.

## Layers

| Layer | Folder | What it owns |
| --- | --- | --- |
| Codec | `src/codec` | field model, decoding and encoding: `analysis`, `mutate`, `raf`, `raf-header`, `img`, `exif`, `raw`, `preview`, `exif-read`, `source` |
| Render | `src/render` | GPU work: `thumbnail`, `histogram`, `pipelines`, `shaders` |
| Worker | `src/worker` | the off-thread boundary: typed protocol, handler, client, host |

Three folders is the whole split. State, React and Effect deliberately live
outside the package: a codec has no lifecycle, and a renderer only needs a
device.

## Worker

The codec runs off the main thread. The package ships the protocol, the handler
and a client; the app supplies a three-line worker file.

```ts
// app worker entry
import { serveImageWorker } from "@shikanime-studio/images/worker";
serveImageWorker(globalThis as never);

// main thread
const client = createImageWorkerClient(
  new Worker(new URL("./images.worker.ts", import.meta.url), { type: "module" }),
);
const tags = await client.run("exif", { file, mimeType });
```

`run` is typed per task: the request kind decides the input and output type, and
each call carries an id so concurrent asks cannot resolve each other. A worker
error rejects everything in flight rather than leaving promises pending.

Where there is no `Worker` — SSR, tests — the same handler runs in-process, so
callers never branch on the environment:

```ts
export async function runImageTask<K>(
  kind: K,
  input: ImageWorkerTasks[K]["input"],
) {
  if (typeof Worker === "undefined") {
    return handleImageRequest({ id: 0, kind, input });
  }
  return workerClient().run(kind, input);
}
```

Today the worker owns the codec (EXIF, preview, container reads) and edits. Rendering
stays on the main thread because it needs the app's `GPUDevice`; moving it means
creating the device inside the worker and handing back `ImageBitmap`s — the next
step, not a rewrite.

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

## Pipelines

`createThumbnailPipeline`, `createHistogramComputePipeline`,
`createHistogramNormalizePipeline`, `createImagePipeline(device, format)` and
`createRawPipeline(device, format)` return the pipeline for a given device. They
never create a device and never cache: fade's atom graph owns that, which is
what keeps this package free of state.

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
- Rendering in the worker.
