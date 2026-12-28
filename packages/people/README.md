# @shikanime-studio/people

Finds the people in a photo, and what of them is where: face, body, hair,
clothes, belongings and backdrop. It runs in the browser, in a worker of its own,
and the photo stays there. In Fade it is behind the masks of people.

```ts
// people.worker.ts: where the app has its models
servePeopleWorker((id) => `/api/models/${id}`);

// the page
const finder = yield* PeopleFinder.make(
  () =>
    new Worker(new URL("people.worker.ts", import.meta.url), {
      type: "module",
    }),
);
const found = yield* finder.find(bitmap); // the bitmap is moved to the worker
```

`found` is a `FoundPeople` of
[`packages/images`](../images/README.md#masks), which draws masks with it. The
worker starts with the first photo, and goes when it has been idle for a minute.

## How it finds them

1. The model tells the parts of the whole photo, scaled to a square of 256 pixels.
2. It looks again, closer, at each person that this shows, and then at each head.
   What it sees is laid over the map, which is at most 1024 cells long.
3. Each head with a face is a person, and what is joined to it is theirs. A large
   part of someone without a face is a person too. There are at most eight, from
   left to right.

`find-people.ts` does this with anything that can tell the parts of an area
(`Look`). Tests give it drawn figures, of which it is known who is where.

## What holds everywhere

- The parts of each place add up to all of it, and each place is one person's.
- Whatever the model says, there are at most 17 looks.
- A model is used only when it is, byte for byte, the one that was asked for.
  It is downloaded once, and then kept by the browser.

## The model

| Model | Made by | License | Size |
| --- | --- | --- | --- |
| [Selfie multiclass](https://ai.google.dev/edge/mediapipe/solutions/vision/image_segmenter) | Google, for MediaPipe | Apache 2.0 | 16 MB |

It runs on [LiteRT.js](https://www.npmjs.com/package/@litertjs/core) (Apache
2.0, 11 MB), on the processor: a mask is then the same on every device, and the
graphics card stays free for the photo. MediaPipe's own library is not used, as
it reports its use to Google.

A look takes about 0.4 seconds on a slow computer.

## Limits

- Wigs, face paint and masks are not tested yet.
- Two people whose heads touch can be taken for one.
- Someone bald can have a part of the head taken for body skin.
