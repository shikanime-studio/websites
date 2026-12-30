# @shikanime-studio/fade-mcp

Lets an assistant, such as Claude, look at and edit the photos that are open in
[Fade](https://fade.shikanime.studio). It is a small program that speaks
[MCP](https://modelcontextprotocol.io) to the assistant, and passes what it asks
to the tab of Fade in your browser. Fade answers, so the program holds no
photos, no edits and no account.

```text
assistant <- MCP, stdio -> fade-mcp <- WebSocket, 127.0.0.1 -> Fade's tab
```

## Tools

| Tool           | What it gives                                              |
| -------------- | ---------------------------------------------------------- |
| `list_photos`  | the files of the open folder, and which have edits         |
| `get_photo`    | camera details, edits, versions and forks of a photo       |
| `view_photo`   | a preview with the edits, whole or in part, and its tones  |
| `list_modules` | every setting with its range, and the presets              |
| `show_photo`   | puts a photo on the user's screen                          |

These only look. `view_photo` can also draw a photo with edits that are not
saved, so the assistant sees what it is about to do.

| Tool              | What it does                                            |
| ----------------- | ------------------------------------------------------- |
| `edit_photo`      | a list of edits as one version, or none if one is wrong |
| `copy_edits`      | gives other photos the edits of one                     |
| `restore_version` | shows a version, and keeps those after it               |
| `fork_photo`      | starts another line of versions, or changes to one      |
| `export_photos`   | asks the user to save photos as files                   |

Once Fade is connected, each of its modules that is on also has a tool, such as
`adjust_light`, with the sliders of the module and their ranges. Fade makes it
from the module itself, so an effect that someone wrote has one too. It does what
`edit_photo` does with `adjust`. A module that is switched off takes its tool
along.

All tools that edit need **Look and edit** in Fade's settings. A photo file is
never changed. Each edit is a version that carries the assistant's name, and one
button in Fade undoes them. When the user changed a photo that the assistant has
not looked at since, `edit_photo` is refused until it does. Fade asks the user
before each export.

A photo is named by the id that
`list_photos` gives. Only Fade knows what the id stands for, so a tool must not
count on it being a file on this computer.

## Install it

```sh
pnpm --filter @shikanime-studio/fade-mcp build
```

- **Claude's desktop app:** open `dist/fade.mcpb`.
- **Any other assistant:** have it run `node <path>/dist/fade-mcp.js`, with
  Node 22 or newer. In Claude Code:
  `claude mcp add fade -- node <path>/dist/fade-mcp.js`.

Then ask the assistant to look at your photos. It answers with a code. Enter it
in Fade under **Settings**, **Assistant**, and choose whether it may edit. Chrome
asks once whether Fade may reach programs on this computer.

## Who can connect

- The program listens on `127.0.0.1` only, on the first free port of 47821 to
  47824, since each assistant app starts a program of its own.
- It takes connections from Fade's address only.
- Both sides prove that they know the code, and neither sends it. The program
  keeps it in `fade-mcp/code` in your configuration folder, which only you can
  read.
- One tab is connected at a time: the one that connected last.

## Where things are

| Path               | What it holds                                         |
| ------------------ | ----------------------------------------------------- |
| `src/tools.ts`     | the tools and what they take, for both sides          |
| `src/commands.json` | the edits that `edit_photo` takes, made from Fade's  |
| `src/messages.ts`  | what goes over the WebSocket                          |
| `src/pairing.ts`   | the code, and proving that one knows it               |
| `src/page.ts`      | the side that runs in Fade                            |
| `src/bridge.ts`    | the side that runs in the program                     |
| `src/server.ts`    | the tools as an MCP server                            |
| `src/main.ts`      | starts the program                                    |
| `bundle/`          | what an assistant app installs the extension by       |

What Fade answers is in `apps/fade/src/lib/assistant/assistant.ts`. A new tool
goes in `tools.ts` first, and the types then ask for its answer there. One that
a plugin of Fade adds describes itself, and Fade tells the program of it. After
a change to Fade's edit commands, run `pnpm vitest run assistant-edits -u` in
`apps/fade`, which writes `commands.json` anew; its test fails until then. Raise
`WireVersion` in `messages.ts` when an older program can't talk to a newer Fade.

To work on it with a local Fade, set `FADE_ORIGIN=http://localhost:3000`.
