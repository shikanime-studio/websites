# @shikanime-studio/companion

Lets an assistant that is on a person's computer answer in one of our apps, and
a camera on a cable put its photos there. It is one small
program, written in Rust, for Mac, Windows and Linux. It starts
Codex when the app asks for it, and carries what they say over the
[Agent Client Protocol](https://agentclientprotocol.com). Fade is the first to
use it.

```text
Fade's tab <- WebSocket, 127.0.0.1 -> studio-companion <- ACP, stdio -> Codex
    '-- its tools, as an MCP server inside of ACP --------------------------'
```

Started with `mcp`, it goes the other way: the person talks in the assistant's
own app, and that app [uses ours](#use-the-apps-from-an-assistants-own-app).

## Start it

```sh
nix run github:shikanime-studio/websites#companion
```

From a copy of the repository, with Rust:

```sh
cd packages/companion
cargo run
```

The first time, a page opens to sign in with a studio account. Leave the program
open, and press **Connect** in Fade, under **Ask**.

Codex has to be installed. What makes it speak ACP is JavaScript. It is fetched
from npm the first time, with [Bun](https://bun.sh) to run it (about 80 MB), so
nobody has to install Node.
`adapters` holds the version and checksum of every part. What came is checked
against those.

Codex uses the ChatGPT account, which it asks to sign in to. The gate lets a page
begin no other sign-in, such as one with a key.

An assistant is added only if it speaks ACP, and signs in by [a standard
protocol](../harness/README.md#which-providers-fit). Claude is none of them: its
makers let no other app use a plan of claude.ai, which leaves a key. [Claude's
own app](#use-the-apps-from-an-assistants-own-app) can use ours.

## Use the apps from an assistant's own app

```text
                                                       .-> Fade's tab
assistant <- MCP, stdio -> companion <-- WebSocket, ---+-> Sorties' tab
                                 |       127.0.0.1     '-> ...
                                 '- no tab here: the address of the app
```

Have the assistant app run `studio-companion mcp`. In Claude Code, with Nix:

```sh
claude mcp add studio -- nix run github:shikanime-studio/websites#companion -- mcp
```

From a copy of the repository, `cargo build --release --package studio-companion`
in `packages/companion` writes `target/release/studio-companion`. Any assistant
that knows [MCP](https://modelcontextprotocol.io) can run that, with `mcp` after
it. In the settings of Claude's desktop app:

```json
{
  "mcpServers": {
    "studio": { "command": "<path>/studio-companion", "args": ["mcp"] }
  }
}
```

Who installed the app has the command already, as the app takes `mcp` too. Then
it shows no icon. Its `command` is:

| System  | Command                                                                     |
| ------- | --------------------------------------------------------------------------- |
| Mac     | `/Applications/Studio Companion.app/Contents/MacOS/studio-companion-desktop` |
| Windows | `%LOCALAPPDATA%\Studio Companion\studio-companion-desktop.exe`, with the folder written out |
| Linux   | the AppImage, wherever it is                                                |

Then ask the assistant for something in one of the apps. The browser opens a page
of Accounts. Sign in and press **Allow**, and it goes on to the app, which
connects by itself. The browser asks once for each app whether it may reach
programs on this computer.

The app has to stay open. When it is open nowhere, the assistant says so, and
gives a link that opens it. Each assistant app starts a program of its own, which
ends with it, and doesn't need the other way to run.

[mcp](../mcp/README.md#tools) says what the tools are, and has the side of the
page.

### How it finds the app

1. **A tab in a browser of this computer.** It answers over `127.0.0.1`.
2. **A tab anywhere else**, such as on a phone, through `/mcp` of the app.

Nobody chooses between them, and the app shows which one it is. A tab that closes
while it is asked is not asked again online, as it may have made the edit.

A tab looks for programs on its own computer only when a program sent the user
there, with `#computer` at the end of the link. The browser asks for a permission
then, which would puzzle people on a phone. It waits online once they have opened
**Settings**, **Assistant** in that browser.

Online, the program has the tools that it knows by itself. Those that only a tab
adds, such as `fade_adjust_light`, need a tab on this computer.

## What the sign-in gives

The program signs in with OAuth, as `studio-programs`, and gets two things:

- **A key for this computer.** The open tab gets the same one from Accounts. It
  is made from the permission that the user gave, and kept in no database.
- **A token for the addresses** of the apps, for all at once. It lasts ten
  minutes, and is renewed as long as the permission stands. Each app takes it for
  the assistant's part of it, and for nothing else.

The key, and what renews the token, are in `shikanime-studio/sign-in.json` in the
configuration folder of the user, which only they can read. Every program of the
studio there shares it, so it is read anew each time, and written only when
nobody else did meanwhile. Name no `scope` and no `resource` when renewing:
Accounts would keep only those.

Once Accounts renews the token no more, the file says so for every program. An
assistant that finds no open tab then asks for another sign-in, as a page that
lost the permission gets no key either and stays away.

To end both, the user removes **Studio on your computer** in Accounts.

## The app

Studio Companion, in `desktop`, is the same program with an icon near the clock,
built with [Tauri](https://tauri.app). Its menu signs in, says how it is, opens
Fade, and can start it with the computer. It has no window. Started with the
computer, it opens no page by itself.

On a Mac it follows [Apple's guidelines for the menu
bar](https://developer.apple.com/design/human-interface-guidelines/the-menu-bar):
a shape without a color, which the system makes light or dark, no icon in the
Dock, and the words that Mac apps use, such as **Open at Login**. `words.rs` has
those beside the ones for other systems.

`icons/make.sh` makes the icons of every system from the drawings next to it,
which show the `companion` mark of
[`design`](../design/src/marks.ts).

```sh
cd packages/companion
cargo run -p studio-companion-desktop
```

On Linux this takes `libwebkit2gtk-4.1-dev`, `libayatana-appindicator3-dev` and
`librsvg2-dev`. `.github/workflows/companion.yaml` tests and builds it on all
three systems. The app is not published yet.

### Release it

Started by hand on `main`, the same workflow leaves the app for Mac and Linux as
a draft on GitHub's releases page. Nobody else sees it until you
publish it there. Windows gets the app from the Microsoft Store, which is still
to come.

Once, before the first release, make the key that signs new versions:

```sh
npx @tauri-apps/cli@2.13.1 signer generate --write-keys companion.key
```

Make it outside of the repository, which everybody can read. In the `trusted`
environment on GitHub, keep the public key as the variable
`COMPANION_UPDATE_KEY`, `companion.key` as the secret `COMPANION_SIGNING_KEY`,
and its password as `COMPANION_SIGNING_PASSWORD`. Keep a copy of all three.
Without the key, the apps that people have take no new version.

For each release:

1. Raise `version` in `Cargo.toml`, say in `release-notes.md` what people get,
   and merge that.
1. Start **Companion** on `main`, under Actions. A draft of the same version is
   replaced.
1. Try the files of the draft, and then publish it as the latest release. The
   apps look there, so no other release of this repository may be the latest.

- **Programs.** An app that is opened with its icon isn't told of the folders
  that a terminal knows. So it asks the person's shell for them once.
- **Updates.** A build with the `updater` plugin in its Tauri settings looks for
  a newer version every six hours, and takes only one that was signed with the
  studio's key. Without it, as now, it never looks.

## What an assistant can do

These assistants are made for code. By themselves they read files and run
commands. Here they have the tools of the app and nothing else:

- `program/src/assistants.rs` switches off what they bring, and leaves out what
  the person set up for code: servers, rules and hooks.
- `program/src/gate.rs` reads every message. A page can't name a folder, a server
  or a setting, or hand over a file. Nothing that it says is taken for a command.
  An assistant gets a yes only for a tool of the page, each time anew.
- Each stands in an empty folder, which goes when it ends. Codex may write
  nowhere.
- Codex still lists a tool that changes files. It is refused.

## Photos of a camera

A page that sends `shoot` gets the photos of all Sony and Fujifilm cameras on a
cable, as they are taken. Nothing else has to be installed.

- [`mtp-rs`](https://github.com/vdavid/mtp-rs) speaks PTP over USB, as all
  cameras do. How each maker hands over a new photo is in `sony.rs` and
  `fujifilm.rs`. It was worked out from the sources of
  [gPhoto2](http://gphoto.org) (LGPL), of which no code is here.
- **Fujifilm** lists its photos, and says little when there is a new one. So the
  list is read every `STUDIO_CAMERA_LOOK`, and what is new in it is fetched.
- **Sony** counts the photos that wait, and holds one at a time in one place.
  That is only read once the camera says that it is ready, as it crashes before.
- It looks for more cameras the whole time. One that comes, goes or is busy
  changes nothing for the others.
- What was taken before a camera is told to be "ready" is only on the card.
- It never deletes from the card, and leaves all settings to the dials.
- A camera whose USB setting is for something else is told as `wrongMode`.
- Each photo waits in `studio-companion/photos` of the person's settings, until
  the page says `kept`. What no page took goes to the next one.
- One page has the cameras at a time. Others are told that they are busy.
- macOS gives each camera to `ptpcamerad`. That is ended before each try. Windows
  keeps cameras for itself, so none is found there.
- Names come from each camera, so two can use the same one. An app that mixes
  cameras should name them by what is in the file, as Fade does.

The tests have cameras that speak PTP over a local port (`src/testings/makers.ts`,
found through `STUDIO_CAMERA_STAND_INS`). `program/src/policy.rs` has all
variables.

## Who can connect

- The program listens on `127.0.0.1` only. That can't be changed.
- It takes connections from the address of Fade only, or from that in
  `STUDIO_FADE`. A browser always says
  which site a connection comes from.
- Both sides prove that they know a key, and neither sends it. Accounts gives it
  to both once the person signs in. [What the sign-in
  gives](#what-the-sign-in-gives) says where it is kept.
- A page of another account is refused, and the program then asks for a new
  sign-in, once for each key. So a person who took the access back can return.

With `mcp`, the same goes for every app, each by its own address, on the first
free port of 47821 to 47824. Each app has one tab connected: the one that
connected last. **Look only** is where every new tab starts, and the page keeps
to it, not the program.

One connection stays open to know what is there. Each conversation has one of
its own, and its assistant ends with it.

## What can be changed

With variables, when the program starts:

| Variable                 | What                                      | Usual value                        |
| ------------------------ | ----------------------------------------- | ---------------------------------- |
| `STUDIO_COMPANION_PORT`  | where it listens                          | 47831                              |
| `STUDIO_GREETING_TIME`   | for a tab to prove that it knows the key  | 10 seconds                         |
| `STUDIO_LARGEST_MESSAGE` | the bytes of the largest message of a tab | 32 MiB                             |
| `STUDIO_FADE`            | the address of Fade                       | <https://fade.shikanime.studio>      |
| `STUDIO_ACCOUNTS`        | the address of Accounts                   | <https://accounts.shikanime.studio>  |
| `STUDIO_SIGN_IN_TIME`    | for the person to sign in                 | 10 minutes                         |
| `STUDIO_ACCOUNTS_TIME`   | for Accounts to answer                    | 10 seconds                         |
| `STUDIO_OPENS_BROWSER`   | whether the page for it opens by itself   | true                               |
| `STUDIO_ANSWER_TIME`     | with `mcp`, for a tab to answer           | 60 seconds                         |
| `STUDIO_TOKEN_MARGIN`    | how long before its end a token is renewed | 30 seconds                        |
| `STUDIO_DEVELOPMENT`     | with `mcp`, whether it takes the apps of the development servers, and not the live ones | false |
| `STUDIO_CODEX_ADAPTER`   | a program that speaks ACP for Codex       | the one that it fetches            |
| `STUDIO_RUNNER`          | Bun, to run what it fetches               | the one that it fetches            |
| `STUDIO_REGISTRY`        | where it fetches from                     | <https://registry.npmjs.org>         |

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

## Test it

```sh
cargo test     # the rules of the program, each by itself
pnpm test      # a page and the program, with stand-ins for the rest
```

The second builds the program first. `STUDIO_COMPANION_PROGRAM` names one that is
built already. What both sides say to each other is written twice, in
`src/messages.ts` and `program/src/messages.rs`. Both are tested with the
samples in `src/messages.json`, so add one for each new message.

`src/testings/assistant.ts` is an assistant app for the browser tests of every
app. To try `mcp` with the development servers by hand, set
`STUDIO_DEVELOPMENT=true` and `STUDIO_ACCOUNTS` to the address of Accounts there.

## Where things are

| Path                        | What it holds                                           |
| --------------------------- | ------------------------------------------------------- |
| `program/src/assistants.rs` | how each assistant is started, and what is switched off |
| `program/src/gate.rs`       | what may pass between the page and an assistant         |
| `program/src/adapters.rs`   | fetches what makes an assistant speak ACP               |
| `program/src/agent.rs`      | starts an assistant, and carries what is said           |
| `program/src/usb.rs`        | finds and opens the cameras that are plugged in         |
| `program/src/tether.rs`     | what each maker does in its own way, with one file each |
| `program/src/cameras.rs`    | which cameras are there, and how it is with each        |
| `program/src/shots.rs`      | photos that wait on this computer                       |
| `program/src/camera.rs`     | hands the photos of the cameras on                      |
| `program/src/companion.rs`  | waits for tabs, and goes along with each                |
| `program/src/greeting.rs`   | proving the secret                                      |
| `program/src/mcp`           | what an assistant's own app talks to                    |
| `program/src/mcp/told.json` | the tools of every app, written by `src/told.spec.ts`   |
| `program/src/programs.rs`   | what is installed on the computer                       |
| `program/src/main.rs`       | starts it in a terminal                                 |
| `desktop/src`               | the icon, its menu, and updates                         |
| `adapters`                  | versions and checksums of what is fetched               |
| `src/messages.ts`           | what goes over the WebSocket                            |
| `src/greeting.ts`           | proving the secret, for the page                        |
| `src/page.ts`               | the side that runs in an app                            |
| `src/testings`              | stand-ins for the assistants and the cameras            |

## Add an assistant

1. Add its name to `AssistantId` in `src/messages.ts` and `messages.rs`. The
   types then ask for the rest in `assistants.rs` and `adapters.rs`.
2. Look at what its tools are once all is switched off, with a model that only
   writes down what it is asked.
3. Say in `gate.rs` how it tells that it uses a tool of the page.
4. Name it in the app.

## Change the version of an adapter

Write it in the `package.json` in its folder of `adapters`, and run
`bun install --omit optional --lockfile-only` there. Try it with the real
assistant.
