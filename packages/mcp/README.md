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
  and goes by the address of the app when that is only open elsewhere.

```text
Claude, ChatGPT, ... <- MCP, HTTPS -> fade.shikanime.studio/mcp
                                          | your room, a Durable Object
                                          '-- WebSocket -- Fade's tab

                                                       .-> Fade's tab
assistant <- MCP, stdio -> studio-mcp <- WebSocket, ---+-> Sorties' tab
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

## Install the program

```sh
pnpm --filter @shikanime-studio/mcp build
```

- **Claude's desktop app:** open `dist/studio.mcpb`.
- **Any other assistant:** have it run `node <path>/dist/studio-mcp.js`, with
  Node 22 or newer. In Claude Code:
  `claude mcp add studio -- node <path>/dist/studio-mcp.js`.

Then ask the assistant for something in one of the apps. The browser opens a page
of Accounts. Sign in and press **Allow**, and it goes on to the app, which
connects by itself. The browser asks once for each app whether it may reach
programs on this computer.

The app has to stay open. When it is open nowhere, the assistant says so, and
gives a link that opens it.

## How the program finds the app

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
- **A token for the addresses**, for all apps at once. It lasts ten minutes, and
  is renewed as long as the permission stands. Each app takes it for the
  assistant's part of it, and for nothing else.

Both are in `shikanime-studio/sign-in.json` in the configuration folder of the
user, which only they can read. Every program of the studio there shares it. Name
no `scope` and no `resource` when renewing: Accounts would keep only those.

To end both, the user removes **Studio on your computer** in Accounts.

### For a program in another language

`LocalKey` in `src/local-key.ts` does this for programs on Node. Another one
shares the same sign-in when it does the same:

1. Listen on `127.0.0.1`, on any free port. Open
   `https://accounts.shikanime.studio/api/auth/oauth2/authorize` in the browser,
   with `client_id=studio-programs`, `response_type=code`,
   `scope=accounts.local offline_access`,
   `resource=https://accounts.shikanime.studio/programs`, a `state`, a
   `code_challenge` with `code_challenge_method=S256`, and
   `redirect_uri=http://127.0.0.1:<port>/callback`.

2. Take `code` from the callback when its `state` is right, and refuse any other
   `Host`. Send it to `/api/auth/oauth2/token` as a form, with
   `grant_type=authorization_code`, `client_id`, `redirect_uri` and
   `code_verifier`. The answer has `access_token`, `refresh_token` and
   `expires_in`, in seconds.

3. Ask for the key with the token: `POST /rpc/local-key/`, with
   `Authorization: Bearer <access_token>` and this JSON:

   ```json
   {
     "_tag": "Request",
     "id": 0,
     "tag": "localAccess",
     "payload": null,
     "headers": []
   }
   ```

   The answer is a list. Its entry with `"_tag": "Exit"` has the key in
   `exit.value.key`, 64 letters of hexadecimal, when `exit.value._tag` is
   `Allowed`.

4. Keep both as `{ "key": "...", "renewal": "<refresh_token>" }` in
   `shikanime-studio/sign-in.json`, below `XDG_CONFIG_HOME`, else `APPDATA`, else
   `~/.config`. Write another file first and rename it, readable by the user
   alone. Read it anew each time, as another program may have changed it.

5. To renew, send `grant_type=refresh_token`, `client_id` and `refresh_token`.
   Write the new one only when the file still has the one that was sent. After a
   400 or 401, set `renewal` to `null` and keep the key.

## Who can connect to the program

- The program listens on `127.0.0.1` only, on the first free port of 47821 to
  47824, since each assistant app starts a program of its own.
- It takes connections from the addresses of the apps only, and goes by the
  address to know which app it is. No app answers for another.
- Both sides prove that they know the key, and neither sends it. Without a
  connection, both go on with the one that they have.
- Each app has one tab connected: the one that connected last.
- **Look only** is where every new tab starts, in each app by itself. The page
  keeps to it, and not the program.

## Where things are

| Path                         | What it holds                                         |
| ---------------------------- | ----------------------------------------------------- |
| `src/apps.ts`                | the apps, and what an assistant is told of each       |
| `src/apps/<app>.ts`          | the tools of one app: names, words and inputs         |
| `src/apps/fade-commands.json` | the edits that `fade_edit_photo` takes, made from Fade's |
| `src/messages.ts`            | what goes over the WebSocket                          |
| `src/accounts.ts`            | asks Accounts for a token                             |
| `src/sign-in.ts`             | signing in from a program, in the browser             |
| `src/key-file.ts`            | what a sign-in gave, on the disk                      |
| `src/local-key.ts`           | the sign-in of the user, which every program shares   |
| `src/token.ts`               | the token for the addresses, renewed in time          |
| `src/online.ts`              | asks an app by its address                            |
| `src/connecting.ts`          | what the assistant says while nothing is connected    |
| `src/pairing.ts`             | proving that one knows the key                        |
| `src/page.ts`                | the side that runs in an app                          |
| `src/answers.ts`             | how a page answers, and says why it can't             |
| `src/bridge.ts`              | the side that runs in the program                     |
| `src/server.ts`              | the tools as an MCP server                            |
| `src/once.ts`                | answers one request over HTTPS, for the address       |
| `src/room.ts`                | passes what is asked to the tab that is in the room   |
| `src/main.ts`                | starts the program                                    |
| `src/testings/assistant.ts`  | an assistant for the browser tests                    |
| `bundle/`                    | what an assistant app installs the extension by       |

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

After a change to Fade's edit commands, run
`pnpm vitest run assistant-edits -u` in `apps/fade`, which writes
`fade-commands.json` anew; its test fails until then. Raise `WireVersion` in
`messages.ts` when an older program can't talk to a newer app.

## Add an app

1. Write its tools in `src/apps/<app>.ts`, and add it to `src/apps.ts`.
2. Put `linkAssistant` in an atom, and `AssistantLink` with it in the root.
3. Give `assistant` to `AppSettings`, for the section in the settings.
4. For its address, copy `src/lib/assistant/assistant-room.ts` of another app,
   export its class from `src/server.ts`, and answer there before the pages. Add
   the Durable Object to `wrangler.jsonc`, and run `pnpm types`.
5. Add its permission to `assistantScopes` in `packages/sdk`, words for it in
   Accounts, and a migration of Accounts with its address, as
   `0014_assistant_addresses.sql` has.

To work with the development servers of the apps, set `STUDIO_DEVELOPMENT=true`.
The program then takes connections from those, and not from the live apps.

These have a usual value, in `src/lib/policy.ts`. Set one in the settings of the
assistant app that starts the program:

| Variable                 | What it decides                                 | Usual value  |
| ------------------------ | ----------------------------------------------- | ------------ |
| `STUDIO_GREETING_TIME`   | how long a tab may take to prove it has the key | `10 seconds` |
| `STUDIO_ANSWER_TIME`     | how long a tab may take to answer               | `60 seconds` |
| `STUDIO_LARGEST_MESSAGE` | the bytes of the largest message of a tab       | 32 MiB       |
| `STUDIO_SIGN_IN_TIME`    | how long the user may take to sign in           | `10 minutes` |
| `STUDIO_ACCOUNTS_TIME`   | how long Accounts may take to answer            | `10 seconds` |
| `STUDIO_TOKEN_MARGIN`    | how long before its end a token is renewed      | `30 seconds` |
| `STUDIO_OPENS_BROWSER`   | whether the page to sign in on opens by itself  | `true`       |
