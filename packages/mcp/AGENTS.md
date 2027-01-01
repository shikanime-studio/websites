# MCP

Lets an assistant use the apps that are open in the browser: through the address
`/mcp` of each app, or through the companion, one program for all of them. That
is written in Rust, in `packages/companion/program/src/mcp`.

Read the `AGENTS.md` of the root, `packages/AGENTS.md` and the `README.md` here
first.

## Careful

- To add a tool: describe it in `src/apps`, answer it in
  `apps/<app>/src/lib/assistant/assistant.ts`, and name it in the words of the
  app, as `assistant.tool.<name>`. Then write it for the companion:
  `pnpm -C packages/companion test told -u`, and `nix fmt`.
- What can't be taken back, or reaches other people, is no tool.
- `src/apps/fade-commands.json` is written by a test of Fade:
  `pnpm -C apps/fade test assistant-edits -u`.
- Raise `WireVersion` in `src/messages.ts` when an older program can't talk to a
  newer app.
- The address and the companion offer the same tools, and say the same. Change
  `server.ts` and `program/src/mcp/session.rs` together. `once.spec.ts` has every
  version of MCP.
- Nothing that is asked or answered is kept or logged on our server. The privacy
  page says so.
