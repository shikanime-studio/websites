# MCP

Lets an assistant use the apps that are open in the browser. One small program
for all of them.

Read the `AGENTS.md` of the root, `packages/AGENTS.md` and the `README.md` here
first.

```sh
pnpm -C packages/mcp build        # writes the program to dist
```

## Careful

- To add a tool: describe it in `src/apps`, answer it in
  `apps/<app>/src/lib/assistant/assistant.ts`, and name it in the words of the
  app, as `assistant.tool.<name>`.
- What can't be taken back, or reaches other people, is no tool.
- `src/apps/fade-commands.json` is written by a test of Fade:
  `pnpm -C apps/fade test assistant-edits -u`.
- Raise `WireVersion` in `src/messages.ts` when an older program can't talk to a
  newer app.
- The program listens on `127.0.0.1` only. Keep it so.
