# @shikanime-studio/mcp

Lets an assistant, such as Claude, use the apps of Shikanime Studio. It speaks
[MCP](https://modelcontextprotocol.io) to the assistant, and passes what it asks
to the tab of the app in your browser. The tab answers, as you, from what is on
your device first.

There are two ways in, with the same tools:

- **The address of an app**, such as `https://fade.shikanime.studio/mcp`, for
  assistants wherever they run. You sign in with Accounts. Nothing is installed.
- **One small program on your computer**, for all apps together. You sign in
  once. It asks the tab on the same computer, with no server of ours in between,
  and goes by the address of the app when that is only open elsewhere. It is the
  [companion](../companion/README.md#use-the-apps-from-an-assistants-own-app),
  started with `mcp`.

This package has what both share: the tools, and the side of the page. It also
has what answers at the address.

```text
Claude, ChatGPT, ... <- MCP, HTTPS -> fade.shikanime.studio/mcp
                                          | your room, a Durable Object
                                          '-- WebSocket -- Fade's tab

                                                       .-> Fade's tab
assistant <- MCP, stdio -> companion <-- WebSocket, ---+-> Sorties' tab
                                 |       127.0.0.1     '-> ...
                                 '- no tab here: the address of the app
```

## Tools

The name of each tool begins with its app, so no two are the same.

| App       | It can look at                                      | It can change                                          |
| --------- | --------------------------------------------------- | ------------------------------------------------------ |
| Fade      | photos, their edits and versions, previews          | edits, as versions that you can undo. It asks to export |
| Sorties   | your sorties, people's names, the days              | a new sortie, the place, the days                      |
| Transfert | the links you sent, without their passwords         | what a link says, and when it ends                     |
| Boites    | the names and sizes of your files and folders       | folders, names, and where things are                   |
| Reiya     | conventions, merch, characters                      | nothing                                                |
| Accounts  | notifications, and which apps use your account      | nothing                                                |

What can't be taken back, or reaches other people, stays with you: choosing a
date and inviting in Sorties, taking back a link in Transfert, deleting
in Boites, signing in.

Fade has the most tools. Once it is connected, each of its modules that is on
also has one, such as `fade_adjust_light`, with the sliders of the module and
their ranges. Fade makes it from the module itself, so an effect that someone
wrote has one too. A module that is switched off takes its tool along. When the
user changed a photo that the assistant has not looked at since,
`fade_edit_photo` is refused until it does.

## Connect to an app by its address

In the app, open **Settings**, **Assistant**, and press **Copy address**. Add it
in the assistant as a connector, sign in, and allow it. In Claude Code:
`claude mcp add --transport http fade https://fade.shikanime.studio/mcp`.

The app has to stay open and signed in, in the browser where you copied the
address. Previews of photos come as pictures, 32 MiB at most.

Who can come in, and to what:

- **Only the assistants on a list**, in `packages/sdk/src/assistants.ts`: Claude,
  ChatGPT with Codex, VS Code and Zed. Each shows a page on the site of its maker
  that says who it is, as
  [MCP asks](https://modelcontextprotocol.io/specification/draft/basic/authorization).
  Accounts reads no other page. To let another in, add where its page is.
- **One app for each permission.** A token is good for the one address that it
  was given for, lasts ten minutes, and is renewed as long as the permission
  stands.
- **One room for each person and app.** The room is found by who the token is
  for. It keeps the names of the tools that the tab added, and nothing of what is
  asked or answered.
- **One tab answers:** the one that was used last.
- **Look only** is where each tab starts, here too, and the tab keeps to it.

The room sleeps while nobody asks, so that open tabs cost nothing on the free
plan. Cloudflare answers the heartbeat of a tab without waking it.

## Where things are

| Path                         | What it holds                                         |
| ---------------------------- | ----------------------------------------------------- |
| `src/apps.ts`                | the apps, and what an assistant is told of each       |
| `src/apps/<app>.ts`          | the tools of one app: names, words and inputs         |
| `src/apps/fade-commands.json` | the edits that `fade_edit_photo` takes, made from Fade's |
| `src/messages.ts`            | what goes over the WebSocket                          |
| `src/pairing.ts`             | proving that one knows the key                        |
| `src/page.ts`                | the side that runs in an app                          |
| `src/answers.ts`             | how a page answers, and says why it can't             |
| `src/asking.ts`              | asking a tab, and what goes wrong then                |
| `src/server.ts`              | the tools as an MCP server                            |
| `src/once.ts`                | answers one request over HTTPS, for the address       |
| `src/room.ts`                | passes what is asked to the tab that is in the room   |

The connection, its settings and the sign in the header are in
`packages/foundation`, in `src/assistant` and `src/components/assistant`. So are
the two sides of the address: `server.ts` checks who asks, and `room-host.ts`
is what the Durable Object of each app runs.

## Add a tool

1. Describe it in `src/apps/<app>.ts`. The types then ask for its answer.
2. Answer it in `src/lib/assistant/assistant.ts` of the app. Leave out what the
   assistant did not ask for, such as addresses of other people.
3. Name it in the app's `messages.ts`, as `assistant.tool.<name>`.

A tool that edits says so with `edits`, and is refused while the user only lets
the assistant look. One that a plugin of Fade adds describes itself, and Fade
tells the program of it.

The companion can't read these files. After any change to a tool, run
`pnpm vitest run told -u` in `packages/companion` and then `nix fmt`, which write
them in its `told.json`; its test fails until then.

After a change to Fade's edit commands, run
`pnpm vitest run assistant-edits -u` in `apps/fade`, which writes
`fade-commands.json` anew; its test fails until then. Raise `WireVersion` in
`messages.ts` when an older program can't talk to a newer app.

## Add an app

1. Write its tools in `src/apps/<app>.ts`, add it to `src/apps.ts`, and write
   `told.json` anew, as above.
2. Put `linkAssistant` in an atom, and `AssistantLink` with it in the root.
3. Give `assistant` to `AppSettings`, for the section in the settings.
4. For its address, copy `src/lib/assistant/assistant-room.ts` of another app,
   export its class from `src/server.ts`, and answer there before the pages. Add
   the Durable Object to `wrangler.jsonc`, and run `pnpm types`.
5. Add its permission to `assistantScopes` in `packages/sdk`, words for it in
   Accounts, and a migration of Accounts with its address, as
   `0014_assistant_addresses.sql` has.
