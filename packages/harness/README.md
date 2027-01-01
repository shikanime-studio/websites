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
| `OwnKey`       | a model at a provider where the person signed in          |
| `Outside`      | an assistant that thinks for itself, such as Codex        |
| `PictureModel` | a model there that changes a picture                       |
| `SignIn`       | signing in there, which gives a key with nothing to copy  |
| `Skill`        | what a model can read up on when it needs it              |
| `Conversation` | asks one thing after another, and tells what happens      |
| `worker`       | runs the loop in a web worker                             |

## What holds everywhere

- The tools run in the order that the model named them, one at a time.
- A model is never asked more often than `mostRounds` for one ask.
- When nobody listens to an ask any more, the model stops.
- A tool reads its input itself, as a model can write anything.
- A key is shown to its provider only, as a header, and is in no error.
- An answer of the model that can't be read is a `ModelFailed`, not a crash.

`conversation.spec.ts`, `built-in-model.spec.ts` and `own-key.spec.ts` check these
over generated conversations.

## Words and pictures

`Said` comes in pieces as the model writes them. Pieces with the same `message`
belong together. `ask` takes `pictures` beside the text, and a tool can answer
with `{ text, pictures }`. `seesPictures` of a `BuiltInModel` and of a model in
`OwnKey.models` says whether it can look at them. Leave them out for one that
can't.

## Skills

A skill is a file `SKILL.md` of the open standard [Agent
Skills](https://agentskills.io): a name, a description, and instructions. The
model gets one tool for all of them. It says the first two of each skill, and
gives the rest once the model asks for it, so many skills take little room.

```ts
const skills = [portrait, ...Option.toArray(Skill.read(text))];
const tools = [light, Skill.tool(skills)];
```

Only the head's `name` and `description` are read. Scripts and other files of a
skill are not.

## In a web worker

```ts
// thinking.worker.ts
import { layer } from "@shikanime-studio/harness/worker";

Effect.runFork(Layer.launch(layer()));

// The page
const address = new URL("./thinking.worker.ts", import.meta.url);
const spawn = () => new Worker(address, { type: "module" });
yield* Conversation.make({ model, instructions, tools, spawn });
```

With `spawn`, a model at a provider is asked from a worker, and the page doesn't
load Pi. The tools still run in the page. The model of Chrome isn't there in
workers, so a conversation with it stays in the page.

## An assistant of its own

Codex has a loop of its own, so it takes the place of Pi.
Give `make` what starts it, with the two streams of ACP:

```ts
const model = { start: Companion.start("codex", { port, secret }) };
yield* Conversation.make({ model, instructions, tools });
```

It is told of the tools over MCP, and has its own rounds and memory. `Called`
and `Finished` come from the tools that ran in the page, not from what it tells.
When it needs a sign-in, it is asked to begin one. If that doesn't help, the
reason is `signedOut`. [companion](../companion/README.md) starts them.

## Which providers fit

People only get a provider or an assistant that has both:

- **A standard sign-in**, OAuth 2 or OpenID Connect, with PKCE. Never a key that
  was copied: it often has no limit, and passes through the clipboard.
- **A standard way to talk**: ACP or MCP for an assistant. A provider has only
  models and no assistant, so the harness is what speaks ACP for it.

| Who | Sign-in | Fits |
| --- | --- | --- |
| Codex | OAuth 2 of ChatGPT, in Codex itself | yes, over ACP |
| Hugging Face | OpenID Connect, with an access token | yes |
| OpenRouter | PKCE, but the rest is its own, and gives a lasting API key | no, the one exception |
| Claude | only a key, for other apps | no, left out |

OpenRouter stays for its choice of models, free ones included. Its key works
until the person deletes it there, so Fade encrypts it. Add no other exception.

## Signing in at a provider

```ts
const returnTo = "https://app.test/signed-in";
const begun = yield* SignIn.begin("openrouter", returnTo); // keep it
const address = yield* SignIn.addressOf(begun);
// The person goes to `address`, and comes back to /signed-in?code=...
const access = yield* SignIn.end([begun], location.search); // an Access
```

OpenRouter and Hugging Face have this, with no app to register and no secret
of ours. Hugging Face reads who is asking from the app itself, so the app
serves `SignIn.clientDocument(name, returnTo)` at `SignIn.clientPath`. That
works only on a site that Hugging Face can reach, and not on `localhost`. The
subscriptions of ChatGPT, Claude and Gemini can't be used from a page at all.

`end` sends nothing unless the address is of a sign-in that was begun. An app
takes the code out of the address before anything else reads that.

## Asking its models

```ts
const [first] = yield* OwnKey.models(access); // those that can use tools
const model: OwnKey.OwnKey = { ...access, model: first.id };
const { ask } = yield* Conversation.make({ model, instructions, tools });
```

The browser talks to the provider itself, through Pi, whose list of models is
loaded with the first conversation. Any model of the provider works, also one
that Pi does not know yet. `OwnKey.providers` has a few for when there is no
list. An `Access` is hidden when it is printed or logged, but not when it is
encoded: encrypt it before it is kept, as `access-store.ts` of Fade does.

These models are told all of a conversation, not the last asks: they check that
what they said before is unchanged.

## Changing a picture

```ts
const [first] = yield* PictureModel.models(access); // those that take pictures
const options = { pictures: 1, size: "1K", megapixels: 1 };
const dollars = yield* PictureModel.priceOf(access, first.id, options); // or null
const made = yield* PictureModel.make(access, {
  model: first.id,
  prompt: "Make the wall blue",
  pictures: [{ bytes, type: "image/jpeg" }],
});
```

Only OpenRouter has these. Every request asks for companies that keep nothing of
what they are sent, and a model that none of them runs is `missing`. OpenRouter
wants more than $1 of credit for any picture, and else it is `unpaid`. `made.cost`
is what it took.

## Another model

A model that runs elsewhere is one function, `reply`. It is given the
instructions, the tools and all that was said, and remembers nothing itself. A
service of ours is one more of these. A provider that Pi knows is one more entry
in `own-key.ts`, `internal/keyed-model.ts` and `internal/provider-lists.ts`.

## What is still a draft

ACP itself is stable. Reaching the tools of the page through it (MCP over ACP) is
not, and comes from the `unstable` part of its SDK. Only `src/internal/acp` knows
of that.

Both ends talk through streams, in the page or to a worker. For a server, the end
in `harness-side.ts` moves there, and the streams become a connection.
