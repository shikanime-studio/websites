# @shikanime-studio/modules

Runs modules that people, or an assistant, write in JavaScript, and lets them at
something of a person only once that person allowed it.

```js
define({
  id: "brightness",
  label: "Brightness",
  needs: ["look"],
  async start(fade) {
    const say = (text) =>
      fade.show([
        { text },
        {
          button: "Measure",
          needs: "look",
          press: async () => {
            const { data } = await fade.look(); // waits until it is allowed
            await say(`The first pixel has ${data[0]} of red`);
          },
        },
      ]);
    await say("Measures the photo");
  },
});
```

Its `guide` says how to use it, in plain text with a paragraph a line. An app
shows that as it is, and never as HTML.

The app runs it, with what it does for modules:

```ts
import { Running } from "@shikanime-studio/modules";

const program = Effect.gen(function* () {
  const running = yield* Running.make(source, {
    primitives, // what it can do once that is allowed
    kept: ({ id }) => allowedBefore(id),
    ask: (question) => askPerson(question), // "once", "always" or "no"
    beat: "2 seconds",
    patience: "20 seconds",
  });
  yield* running.start;
  return yield* running.stopped; // gone with the scope, or when it breaks
});
```

`sealedModules()` from `@shikanime-studio/modules/vite` goes into the app's
`vite.config.ts`.

## What holds

- A module runs as real JavaScript in a worker, in the sealed frame of
  [`packages/effects`](../effects/README.md). It reaches no address, no storage
  and no page, and all that it can do is ask the app.
- It gets only what it named in `needs`, and only after a person said yes. It is
  asked once, when it is needed, and the module waits.
- Taking a capability back stops what runs with it.
- It has no page of its own, as that could send data away by going to another
  address. It says what its panel has, and the app draws that. So it can't look
  like a question of the app.
- What it sends is checked against a contract. A module that is stuck, or that
  used up its memory, is noticed because it goes silent.

## What to allow

| Key                       | Lets it                                          |
| ------------------------- | ------------------------------------------------ |
| `look`                    | see the photo                                    |
| `know`                    | read its name, dates, place and stars            |
| `edit`                    | change how the photo is edited                   |
| `network:api.example.com` | send to this address, and read what comes back   |

Showing a panel and keeping its own settings need no capability. When a module
that can see the photo asks for an address, or the other way around, the
question has that in `leaks`, for the app to say both in one sentence.

## Limits

- Chromium ends the whole frame at about 4 GB of memory. What Firefox and Safari
  do then is not known.
- The code is JavaScript and not TypeScript: nothing here turns one into the
  other.
