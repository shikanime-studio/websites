# @shikanime-studio/harness

Lets an AI model use the tools of an app. It runs
[Pi](https://github.com/earendil-works/pi) as the loop between the two, and
speaks the [Agent Client Protocol](https://agentclientprotocol.com) with the app.
Fade is the first to use it, to edit a photo that is described in words.

```ts
import { BuiltInModel, Tool } from "@shikanime-studio/harness";
import * as Conversation from "@shikanime-studio/harness/conversation";

const light: Tool.Tool = {
  name: "adjust_light",
  description: "Sets Light.",
  inputSchema: {
    type: "object",
    properties: { exposure: { type: "number", minimum: -5, maximum: 5 } },
  },
  run: (input) => setExposure(input), // an Effect of what to tell the model
};

const program = Effect.gen(function* () {
  const { ask } = yield* Conversation.make({
    model: BuiltInModel.make({ languages: ["en"] }),
    instructions: "You edit one photo.",
    tools: [light],
  });
  yield* ask({ text: "Brighter", situation: "exposure is 0" }).pipe(
    Stream.runForEach((event) => Effect.log(event)),
  );
});
```

`Conversation` has an address of its own because it brings Pi and the protocol,
some 65 kB: load it with `import()` once it is needed.

## Modules

| Module         | What it is                                                |
| -------------- | --------------------------------------------------------- |
| `Tool`         | what a model can do in the app, and how it is refused     |
| `Model`        | what answers: a function from what was said to a reply    |
| `BuiltInModel` | the model of Chrome: is it there, get it, ask it          |
| `OwnKey`       | a model of Claude or Gemini, with a key of the person     |
| `Conversation` | asks one thing after another, and tells what happens      |

## What holds everywhere

- The tools run in the order that the model named them, one at a time.
- A model is never asked more often than `mostRounds` for one ask.
- When nobody listens to an ask any more, the model stops.
- A tool reads its input itself, as a model can write anything.
- A key is shown to its provider only, as a header, and is in no error.
- An answer of the model that can't be read is a `ModelFailed`, not a crash.

`conversation.spec.ts`, `built-in-model.spec.ts` and `own-key.spec.ts` check these
over generated conversations.

## A key of the person

```ts
const own = yield* Schema.decodeUnknownEffect(OwnKey.OwnKey)({
  provider: "anthropic",
  model: "claude-haiku-5-5",
  key: typed,
});
yield* OwnKey.check(own); // free: it asks about the model only
const { ask } = yield* Conversation.make({ model: own, instructions, tools });
```

The page talks to the provider itself, through Pi. Only Anthropic and Google are
here, as both answer pages. The library of a provider is loaded with the first
conversation. An `OwnKey` hides its key when it is printed or logged, but not when
it is encoded, so take care where that goes.

These models are told all of a conversation, not the last asks: they check that
what they said before is unchanged.

## Another model

A model that runs elsewhere is one function, `reply`. It is given the
instructions, the tools and all that was said, and remembers nothing itself. A
service of ours is one more of these. A provider that Pi knows is one more entry
in `own-key.ts` and `internal/keyed-model.ts`.

## What is still a draft

ACP itself is stable. Reaching the tools of the page through it (MCP over ACP) is
not, and comes from the `unstable` part of its SDK. Only `src/internal/acp` knows
of that.

Both ends run in the page and talk through streams. For a server, the end in
`harness-side.ts` moves there, and the streams become a connection.
