# @shikanime-studio/effects

Turns an effect that someone wrote in TypeScript into a shader, without letting
its code near anything. Fade draws photos with what comes out. It also follows
actions, which change edits, in the same way.

```ts
import { d, PhotoEffect, Slider, std } from "fade";

export default PhotoEffect.make({
  id: "sepia",
  label: "Sepia",
  sliders: {
    amount: Slider.make({
      label: "Amount",
      default: 0,
      min: 0,
      max: 1,
      step: 0.01,
    }),
  },
  reach: 0,
  pixel:
    ({ sliders, read, brightness }) =>
    (at) => {
      "use gpu";
      const color = read(at);
      const toned = d.vec3f(1.1, 0.95, 0.75).mul(brightness(color));
      return std.mix(color, toned, sliders.amount);
    },
});
```

All that an effect can import is `fade`, which is [`src/fade.ts`](src/fade.ts).
It says what each part is for, and is written like a package of Effect: a module
for each thing, with a `make`. There are whole effects in
[`examples`](examples).

- At the defaults of its sliders, an effect leaves the photo as it is.
- `guide` says how to use it, in plain text with a paragraph a line. Fade shows
  it on the page behind the **?** of the effect. An action can have one too.
- `reach` says how far from its own place a pixel reads, as a number or as the
  name of a slider. Distances are in `drawing.unit`, a thousandth of the longest
  side of the photo, so that a screen and an export look alike. An effect that
  looks at the same few pixels at any size says `reach: { pixels: 5 }`.
- `drawing.scale` is how many pixels of the drawing one of the photo takes: less
  than 1 on a screen. It is for what belongs to the pixels of the photo, like
  sharpening.
- `read` gives the color at a place. An effect sees the photo as it is after
  the steps before it, and gives one color for each pixel.

## Several passes

An effect can make drawings first, for itself to read: a glow is what is bright,
spread to the sides, and then up and down. Each is a pass, by name:

```ts
export default PhotoEffect.make({
  // …
  reach: 0,
  passes: {
    lights: {
      reach: 0,
      pixel:
        ({ read, brightness }) =>
        (at) => {
          "use gpu";
          const color = read(at);
          return d.vec4f(color.mul(std.step(0.8, brightness(color))), 1);
        },
    },
  },
  pixel:
    ({ sliders, read, passes }) =>
    (at) => {
      "use gpu";
      return read(at).add(passes.lights(at).xyz.mul(sliders.amount));
    },
});
```

- They are drawn in the order in which they are written. Each sees the photo with
  `read`, and what those before it drew with `passes`.
- A pass gives four numbers for each pixel, which can also be below 0.
- With `times` it is drawn that often. It reads what it drew the time before by
  its own name, and the first time that is the photo. `drawing.round` is how
  many times it was drawn before. This is how to sort pixels: see
  [`melt.ts`](examples/melt.ts).
- Each says its own `reach`, for one time. Fade adds them up.
- There can be 8 passes. An effect draws 64 times at most, with all rounds, and
  needs 3 drawings at once at most, as each is as large as the photo.
  Fade says which of these is broken.

## Only colors

An effect that makes each color from that color alone says so with `makeColor`:

```ts
import { PhotoEffect, Slider, std } from "fade";

export default PhotoEffect.makeColor({
  // …
  color:
    ({ sliders, brightness }) =>
    (color, place) => {
      "use gpu";
      return std.mix(color, std.saturate(color), sliders.amount);
    },
});
```

- `place` is where the color is in the crop, from 0 to 1 on both sides.
- It has no `reach`, no passes and no pictures.
- Those that come with Fade are drawn together with all others like them, in one
  go. One that someone added is drawn by itself for now.
- `Color` has what is often done with one: its hue turned, or a tint.

A slider can have a `track`, which is the colors that it leads to: a list, or the
slider whose hue it has more of (`hueOf`) or a darker shade of (`darkerOf`). `controls`
can name a wheel that sets a hue and its strength at once, and with `apart` each
slider can be an edit of its own.

### Curves

An effect of colors can have up to 4 curves, which a person bends:

```ts
export default PhotoEffect.makeColor({
  // …
  curves: {
    strength: {
      label: "Strength by hue",
      group: "Hue",
      axis: "hue",
      points: [
        { slider: "reds", at: 0 },
        { slider: "greens", at: 1 / 3 },
        { slider: "blues", at: 2 / 3 },
      ],
    },
  },
  color:
    ({ curves, brightness }) =>
    (color) => {
      "use gpu";
      const by = curves.strength(Color.hue(color));
      return std.mix(d.vec3f(brightness(color)), color, 1 + by);
    },
});
```

- A curve is from -1 to 1 high, at places from 0 to 1. It is level at 0 until
  someone bends it.
- Each of its own points has a slider that holds it. People can place 8 more on
  it, which Fade keeps without a slider.
- `axis` says what goes from left to right: `tone`, `saturation` or `hue`. Hues
  begin again where they end.
- `ground` is what is shown behind it: rows of colors, from what the lowest
  place leads to up to the highest.

## Pictures

An effect can draw with up to 4 pictures, such as paper or a light leak:

```ts
import { PhotoEffect, Picture } from "fade";

export default PhotoEffect.make({
  // …
  pictures: { paper: Picture.make({ id: "3f…" }) },
  pixel:
    ({ read, pictures }) =>
    (at) => {
      "use gpu";
      return read(at).mul(pictures.paper(at).xyz);
    },
});
```

- The `id` is the start of the SHA-256 of the file, in 32 hexadecimal digits. The
  code only names a picture, so it stays a text that a person can read. Whoever
  draws with the effect has the files.
- `pictures.paper(at)` is the picture at that place of the photo, with how solid
  it is as the last number. It covers the photo, in its middle, and stands or
  lies as the photo does. Past its edge it goes on in a mirror.
- While a picture is missing, the effect leaves the photo as it is.

[`picture.ts`](examples/picture.ts) is what Fade makes of a picture that someone
chooses. Fade finds the picture and `blend` in its code and changes them there,
so both are written the way they are in the example.

## Actions

An action draws nothing. It changes how the photos that someone chose are
edited, as a person would with the sliders:

```ts
import { EditAction, Slider } from "fade";

export default EditAction.make({
  id: "brighter",
  label: "Brighter",
  sliders: {
    by: Slider.make({ label: "By", default: 0.3, min: 0, max: 1, step: 0.1 }),
  },
  run: ({ photos, sliders }) =>
    photos.map(({ settings }) => ({
      light: { exposure: (settings.light?.exposure ?? 0) + sliders.by },
    })),
});
```

- `photos` has the settings of each, by the id of the tool and then of its
  slider. An action never sees the photo, its name or its file.
- It gives a list with what to set on each photo, in the same order. What it
  leaves out stays as it is.
- With `fewest` it says how many photos it needs. See
  [`gradualEdits`](listed/gradualEdits/action.ts), which leads a time-lapse from the
  edits of its first photo to those of its last.

It changes nothing itself. Whoever starts it gets the list, checks it, and moves
the sliders. Fade asks before it adds one, and starts it only on photos that
someone chose.

## Using it

```ts
// vite.config.ts
export default defineConfig({ plugins: [sealedEffects()] });

// the page
const effect = yield* compileEffect(source);
```

`effect` is an `AddedEffect` of [`packages/images`](../images/README.md): its
sliders and its shader, as data. For an action there are
`describeAction(source)` and `runAction(source, { photos, sliders })`. What goes
wrong is data too (`EffectProblem`): a `kind`, a message, and the line where it
is known. So a person can read it, and so can a program that writes plugins. For
a model that writes effects, `EffectWriting` says in few words how.

## The effects that Fade comes with

Some effects of Fade itself are written like this too: those in [`own`](own).
Nothing about them is special. What came of each is kept as data in
`packages/images/src/engine/made`, so nobody waits for it, and Fade draws them as
it does any other. After a change, write it again with the tests, which
otherwise fail:

```bash
pnpm -C packages/effects test -u
```

## The marketplace

People share presets and effects from Fade itself, which keeps those on its
server. The studio's own come with Fade: the folders in [`listed`](listed), each
named after the id of its plugin. In each is `about.json`: its `name`, its
`author`, one or more `tags` to find it by (`LookTags` in `src/tags.ts`), and
what it does in one line. Its `guide` says how to go about it, in a few short
paragraphs of plain text, one a line, and names each slider. Both are in every
language.
Next to it is one of these:

- `effect.ts`: an effect, as above. Its `about.json` also has `shown`: where its
  sliders are in the picture that Fade shows of it.
- `action.ts`: an action, as above.
- `preset.json`: a preset, which is settings for the tools that Fade comes with,
  by the id of the tool and then of its slider. There is no code in it.

To send one in, open a pull request with such a folder. The tests draw it, check
that an effect changes nothing at the defaults of its sliders, and that a preset
only moves sliders there are. A person then reads it before it is listed. By
sending it you agree to the license of this repository.

To update one, change its `effect.ts`, `action.ts` or `preset.json`. People who
added it are offered the new version. Keep the id of an effect and the names of
its sliders: they are in saved edits.

`@shikanime-studio/effects/listed` has all of them, for the page that shows them.

## How it is sealed

1. The code of an effect never becomes code of JavaScript. The parser of Babel
   reads it, `sealed/program.ts` takes the types out, and
   `sealed/interpret.ts` follows what is left step by step. So it can do what is
   written there and no more: it knows what `fade` exports, `Math` and a few more
   (`Globals` in `sealed/reach.ts`), and no page, network or storage. The names
   that lead from any value to `Function` are closed. After five million steps
   it is told to be too slow.
2. All of that is in a worker, within a frame that has an origin of its own, may
   reach no address and may turn no text into code (`seal.ts`). So a mistake in
   the first part still opens nothing, and nothing holds up the page. It ends
   after 20 seconds.
3. In there TypeGPU turns the function into WGSL (`sealed/shader.ts`). All
   of this is a file of its own, about 0.2 MB to download, which the page reads
   for the first effect. Fade also keeps it for when there is no connection.
4. Page and worker talk in Effect RPC, by the contract in `sealed/contract.ts`.
   The frame only passes on what they say. Anyone could have made up what comes
   out, so the page checks it against that contract, and takes nothing else
   (`askWorker`).
5. `packages/images` makes sure that a shader can only read the photo and the
   passes, and write its drawing, and that its loops end. All passes of an effect
   share the rounds that one shader may have.

What a plugin can't use: classes, `this`, `async`, generators, regular
expressions, labels and namespaces. The message says so, with the line.

A shader still runs on the graphics card, and nothing can stop a slow one
halfway. See the README of `packages/images` for what is done about that.
