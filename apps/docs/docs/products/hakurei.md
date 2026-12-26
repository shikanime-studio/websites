---
sidebar_position: 19
---

# Hakurei

Hakurei is an online game with turn-based fights on a grid, in the world of
Touhou. Everyone plays in the same Gensokyo. The way of fighting is inspired by
Dofus.

**State:** fights can be played against the computer. There is no public server,
so you run both sides from the
[code](https://github.com/shikanime-studio/hakurei).

## Play

```sh
direnv allow                                              # the tools
cargo run -p hakurei-server -- --addr 127.0.0.1:50051     # first terminal
cargo run -p hakurei-app                                  # second terminal
```

- **Each turn** you have points to act (AP) and points to move (MP). A spellcard
  costs AP, a step costs MP.
- **Click** a cell to move there, or to cast the chosen spellcard. `1`, `2` and
  `3` choose one, `Esc` puts it back, `Space` ends the turn.
- **The camera** moves with `WASD` or the arrows, zooms with the wheel, and `F`
  makes it follow the character whose turn it is.

The server starts a small fight. `HAKUREI_SCENARIO` chooses another one, such as
`misty_lake` or `scarlet_devil_mansion`.

## How it is built

One rule decides everything: **the rules of the game are a pure function**. The
same start and the same commands always give the same fight. A command that is
not allowed changes nothing.

```mermaid
flowchart LR
  APP[hakurei-app: the game] --> S
  CL[hakurei-client: no screen] --> S
  AG[hakurei-agent: AI player] --> CL
  PT[hakurei-playtest] --> CL
  S["hakurei-server: the only truth"] --> CORE[hakurei-core: the rules]
  CON[hakurei-content: places, enemies] --> S
  S --> PG[(PostgreSQL, optional)]
```

| Part               | Does                                                                  |
| ------------------ | --------------------------------------------------------------------- |
| `hakurei-core`     | the rules, without network or screen                                  |
| `hakurei-server`   | holds the world, checks every command, plays the enemies, over gRPC   |
| `hakurei-app`      | the game on the screen, made with gpui; it only shows what the server says |
| `hakurei-client`   | a client without a screen, for programs                               |
| `hakurei-content`  | the places, the fights, the enemies and experience points             |
| `hakurei-agent`    | an AI that plays                                                      |
| `hakurei-playtest` | plays fights by itself and judges them                                |

- **The server decides.** A client sends what it wants to do, and gets back what
  happened. So a changed client can't cheat.
- **Without a database** the world is lost when the server stops. With
  `DATABASE_URL` it is saved after every command.
- **Sign-in** uses OpenID Connect if the server is given an issuer. Without one,
  the server only listens on your own computer, unless you insist.

## Work on it

```sh
cargo test --workspace --exclude hakurei-server
nix flake check --impure
```

The design is in `docs/design/`, starting with `NORTH-STAR.md`, and the
decisions are in `docs/adr/`. Commits need a `Signed-off-by` line.

The code is under the Business Source License 1.1: using it in production needs
a license until it becomes open source in 2030. Touhou Project is © ZUN and Team
Shanghai Alice; this is an unofficial fan work.
