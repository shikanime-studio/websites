# @shikanime-studio/companion

Lets an assistant that is on a person's computer answer in one of our apps, and
a camera on a cable put its photos there. It is one small program. It starts
Codex or Claude when the app asks for it, and carries what they say over the
[Agent Client Protocol](https://agentclientprotocol.com). Fade is the first to
use it.

```text
Fade's tab <- WebSocket, 127.0.0.1 -> studio-companion <- ACP, stdio -> Codex
    '-- its tools, as an MCP server inside of ACP --------------------------'
```

[mcp](../mcp/README.md) goes the other way: there, the person talks in the
assistant's own app, and that app uses ours.

## Start it

```sh
nix run github:shikanime-studio/websites#companion
```

From a copy of the repository, with Node 22 or newer:

```sh
pnpm --filter @shikanime-studio/companion build
node packages/companion/dist/studio-companion.js
```

The first time, a page opens to sign in with a studio account. Leave the program
open, and press **Connect** in Fade, under **Ask**.

The assistants have to be installed. What makes each speak ACP is fetched from
npm the first time, in the version that `src/lib/policy.ts` names.

| Assistant | Program  | Who pays                                                 |
| --------- | -------- | -------------------------------------------------------- |
| Codex     | `codex`  | the ChatGPT account, which it asks to sign in to         |
| Claude    | `claude` | an API key, in `ANTHROPIC_API_KEY` of this program       |

Anthropic lets no other app use a plan of claude.ai, so the companion refuses
one. With a plan, use Claude's own app with [mcp](../mcp/README.md).

## What an assistant can do

These assistants are made for code. By themselves they read files and run
commands. Here they have the tools of the app and nothing else:

- `src/assistants.ts` switches off what they bring, and leaves out what the
  person set up for code: servers, rules and hooks.
- `src/gate.ts` reads every message. A page can't name a folder, a server or a
  setting, or hand over a file. Nothing that it says is taken for a command. An
  assistant gets a yes only for a tool of the page, each time anew.
- Each stands in an empty folder, which goes when it ends. Codex may write
  nowhere.
- Codex still lists a tool that changes files. It is refused.

## Photos of a camera

A page that sends `shoot` gets the photos of the camera on a cable, as they are
taken. [gPhoto2](http://gphoto.org) speaks with the camera. It is a program of
its own (GPL), and comes with the one from Nix. Without Nix, install `gphoto2`.

- Sony and Fujifilm come first. Another camera that gPhoto2 can control is taken
  when none of those is there.
- It never deletes from the card: `--keep` is always there.
- Each photo waits in `studio-companion/photos` of the person's settings, until
  the page says `kept`. What no page took goes to the next one.
- One page has the camera at a time. Others are told that it is busy.
- macOS gives each camera to `ptpcamerad`. That is ended before each try.
- Cameras of Sony tell no names, so their photos are called after the time.

It was tried with gPhoto2's own virtual camera, and not yet with a real one.
`src/lib/policy.ts` has the variables, such as `STUDIO_CAMERA_PROGRAM`.

## Who can connect

- The program listens on `127.0.0.1` only. That can't be changed.
- It takes connections from the address of Fade only. A browser always says
  which site a connection comes from.
- Both sides prove that they know a key, and neither sends it. Accounts gives it
  to both once the person signs in, which the program asks for when it starts. It
  is [the same sign-in](../mcp/README.md#what-the-sign-in-gives) as for `mcp`. A
  page of another account is refused, and the program then asks for a new one.

One connection stays open to know what is there. Each conversation has one of
its own, and its assistant ends with it.

## What can be changed

With variables, when the program starts:

| Variable                 | What                                      | Usual value                        |
| ------------------------ | ----------------------------------------- | ---------------------------------- |
| `STUDIO_COMPANION_PORT`  | where it listens                          | 47831                              |
| `STUDIO_GREETING_TIME`   | for a tab to prove that it knows the key  | 10 seconds                         |
| `STUDIO_LARGEST_MESSAGE` | the bytes of the largest message of a tab | 32 MiB                             |
| `STUDIO_SIGN_IN_TIME`    | for the person to sign in                 | 10 minutes                         |
| `STUDIO_OPENS_BROWSER`   | whether the page for it opens by itself   | true                               |
| `STUDIO_CODEX_ADAPTER`   | what speaks ACP for Codex, from npm       | the version in `src/lib/policy.ts` |
| `STUDIO_CLAUDE_ADAPTER`  | the same for Claude                       | the version in `src/lib/policy.ts` |

An app that is to find another port has to be built with it. Fade takes
`VITE_COMPANION_PORT`.

## Use it in an app

```ts
import { Companion } from "@shikanime-studio/companion";

const { assistants, closed } = yield* Companion.open({ port, secret });
const streams = yield* Companion.start("codex", { port, secret });
```

```ts
const fromCamera = Companion.shoot({ port, secret, largest });
```

The streams of `start` go in `Conversation.make` of
[harness](../harness/README.md#an-assistant-of-its-own), as `model`.

## Where things are

| Path                 | What it holds                                          |
| -------------------- | ------------------------------------------------------ |
| `src/assistants.ts`  | how each assistant is started, and what is switched off |
| `src/gate.ts`        | what may pass between the page and an assistant        |
| `src/messages.ts`    | what goes over the WebSocket                           |
| `src/greeting.ts`    | proving the secret, on both sides                      |
| `src/page.ts`        | the side that runs in an app                           |
| `src/programs.ts`    | what is installed on the computer                      |
| `src/agent.ts`       | starts an assistant, and carries what is said          |
| `src/cameras.ts`     | what gPhoto2 says, and which camera is taken           |
| `src/camera.ts`      | hands the photos of the camera on                      |
| `src/main.ts`        | starts the program                                     |
| `src/testings/`      | stand-ins for the assistants and the camera            |

## Add an assistant

1. Add its name to `AssistantId` in `src/messages.ts`. The types then ask for
   the rest in `src/assistants.ts`.
2. Look at what its tools are once all is switched off, with a model that only
   writes down what it is asked.
3. Say in `gate.ts` how it tells that it uses a tool of the page.
4. Name it in the app.
