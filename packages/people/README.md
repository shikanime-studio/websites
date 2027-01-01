# @shikanime-studio/people

Finds the people in a photo, and what of them is where: face, body, hair,
clothes, belongings and backdrop. It runs in the browser, in a worker of its own,
and the photo stays there. In Fade it is behind the masks of people.

```ts
// people.worker.ts: where the app has its models
const worker = PeopleWorker.layer({ modelUrl: (id) => `/api/models/${id}` });
Effect.runFork(Layer.launch(worker));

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
3. Each head with a face is a person, and what is joined to it is theirs. A
   large part of someone without a face is a person too. There are at most
   eight, from left to right.
4. In each face, a second model tells where 478 points are, from which come the
   outlines of eyes, irises, brows, eyelids, lashes, cheeks, lips, teeth and
   the hairline, and where the eyes, nose, mouth and jaw are to bend them
   (`outlines.ts`). It needs a face upright and in the middle, so it looks once
   to see how the face is turned, and once more with that undone. A face that
   is not upright enough for the first look is tried on its sides and upside
   down.

`internal/find/find-people.ts` does this with anything that can tell the parts
of an area (`Look`) and the points of a face (`FaceLook`). Tests give it drawn
figures, of which it is known who is where.

## Bodies

`findBodies(photo, people)` takes who was found, and says how wide the body of
each is at the shoulders, waist and hips and along the arms and legs.

1. A third model tells where the joints of someone are. It looks at all of the
   person once, tried on every side as faces are, and once more with the body
   upright and in the middle.
2. From a line between two joints it goes to both sides, until the map of who is
   where says that the person ends. Where that is much further than usual, such
   as at an arm held against the body, it takes the usual width instead.

In a portrait from close up, the model takes a face for a whole body. So a body
counts only if its nose is where the face has it, and if it goes down from there,
further than the face is long.

## Hands and nails

`findHands(photo, people)` takes who was found too, and gives outlines of their
bare hands and the nails that show, which masks draw like those of a face.

1. A model looks for palms in the square around each person, and closer at each
   part of bare skin.
2. Another tells where 21 joints of each hand are. It looks twice, as a palm says
   little of where the fingertips are.
3. Every joint is as wide as on most hands, for the length of the palm. Where
   fewer than four in ten joints are on bare skin, the hand is in a glove, and has
   no outlines.
4. Nails are at the end of the last bone of each finger. They show on the back of
   a hand, and on fingers that curl into a palm.

## Blemishes and lint

`Blemish.find(picture, { people, sensitivity })` finds small spots on skin that
are darker or redder than the skin on every side of them. There is no model in
it. A line, an edge or a shadow goes on in some direction, so it is none. It
can't tell a freckle from a blemish: show what it found, and let people take
spots away. With `on: "clothes"` it looks at what people wear, for lighter spots
as well as darker ones.

## What holds everywhere

- The parts of each place add up to all of it, and each place is one person's.
- Whatever the models say, there are at most 17 looks at parts, and five at each
  of at most twelve faces and eight bodies. For hands, there are at most 20 looks
  for palms, and two at each of at most 16 hands.
- A face of which it is not sure has no outlines, and can't be bent.
- A model is used only when it is, byte for byte, the one that was asked for.
  It is downloaded once, and then kept by the browser.

## The models

| Model | Made by | License | Size |
| --- | --- | --- | --- |
| [Selfie multiclass](https://ai.google.dev/edge/mediapipe/solutions/vision/image_segmenter) | Google, for MediaPipe | Apache 2.0 | 16 MB |
| [Face landmarks](https://ai.google.dev/edge/mediapipe/solutions/vision/face_landmarker) | Google, for MediaPipe | Apache 2.0 | 4 MB |
| [Pose landmarks](https://ai.google.dev/edge/mediapipe/solutions/vision/pose_landmarker) (full) | Google, for MediaPipe | Apache 2.0 | 9 MB, only for bodies |
| [Hand landmarks](https://ai.google.dev/edge/mediapipe/solutions/vision/hand_landmarker) | Google, for MediaPipe ([model card](https://storage.googleapis.com/mediapipe-assets/Model%20Card%20Hand%20Tracking%20(Lite_Full)%20with%20Fairness%20Oct%202021.pdf)) | Apache 2.0 | 8 MB, only for hands |

They run on [LiteRT.js](https://www.npmjs.com/package/@litertjs/core) (Apache
2.0, 11 MB), on the processor: a mask is then the same on every device, and the
graphics card stays free for the photo. MediaPipe's own library is not used, as
it reports its use to Google.

A look takes about 0.4 seconds on a slow computer.

## Limits

- Someone in profile has points where the hidden eye would be.
- Wigs, face paint and masks are not tested yet.
- Two people whose heads touch can be taken for one.
- Someone bald can have a part of the head taken for body skin.
