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
| `Conversation` | asks one thing after another, and tells what happens      |

## What holds everywhere

- The tools run in the order that the model named them, one at a time.
- A model is never asked more often than `mostRounds` for one ask.
- When nobody listens to an ask any more, the model stops.
- A tool reads its input itself, as a model can write anything.
- An answer of the model that can't be read is a `ModelFailed`, not a crash.

`conversation.spec.ts` and `built-in-model.spec.ts` check these over generated
conversations.

## Another model

A model is one function, `reply`. It is given the instructions, the tools and
all that was said, and remembers nothing itself. A provider with a key of the
person, or a service of ours, is one more of these.

## What is still a draft

ACP itself is stable. Reaching the tools of the page through it (MCP over ACP) is
not, and comes from the `unstable` part of its SDK. Only `src/internal/acp` knows
of that.

Both ends run in the page and talk through streams. For a server, the end in
`harness-side.ts` moves there, and the streams become a connection.
