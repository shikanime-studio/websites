---
sidebar_position: 19
sidebar_label: Hakurei
---

# Hakurei

Hakurei is an online game with turn-based fights on a grid, in the world of
Touhou. Everyone plays in the same Gensokyo. The way of fighting is inspired by
Dofus.

**State:** fights can be played against the computer. There is no public server,
so you run both sides from the
[code](https://github.com/shikanime-studio/hakurei).

Its [site](./develop.md) presents the game, in English, French and Japanese.

## Play it

Before you begin, get the [code](https://github.com/shikanime-studio/hakurei),
with [Nix and direnv](../../contributing/get-started.md) for its tools.

1. In the folder of the code, load the tools:

   ```sh
   direnv allow
   ```

2. Start the server:

   ```sh
   cargo run -p hakurei-server -- --addr 127.0.0.1:50051
   ```

3. In a second terminal, start the game:

   ```sh
   cargo run -p hakurei-app
   ```

The server starts a small fight. To play another one, set `HAKUREI_SCENARIO`,
such as to `misty_lake` or `scarlet_devil_mansion`.

## Controls

| To                                    | Use                              |
| ------------------------------------- | -------------------------------- |
| move, or cast the chosen spellcard    | click a cell                     |
| choose a spellcard, or put it back    | `1`, `2`, `3`, or `Esc`          |
| end the turn                          | `Space`                          |
| move the camera                       | `WASD`, or the arrows            |
| zoom                                  | the wheel                        |
| follow the character whose turn it is | `F`                              |

Each turn you have points to act (AP) and points to move (MP). A spellcard costs
AP, and a step costs MP.

## How it's built

One rule decides everything: **the rules of the game are a pure function**. The
same start and the same commands always give the same fight. A command that is
not allowed changes nothing.

```mermaid
flowchart LR
  APP[hakurei-app: the game] --> S["hakurei-server: the only truth"]
  CL[hakurei-client: no screen] --> S
  AG[hakurei-agent: AI player] --> CL
  PT[hakurei-playtest] --> CL
  S --> CORE[hakurei-core: the rules]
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

## Develop it

```sh
cargo test --workspace --exclude hakurei-server
nix flake check --impure
```

The design is in `docs/design/`, starting with `NORTH-STAR.md`, and the
decisions are in `docs/adr/`. Commits need a `Signed-off-by` line.

## Learn more

- [Architecture of the site](./architecture.md): how the page is built
- [Develop the site](./develop.md): run it, and change its words or pictures

## License

The code is under the Business Source License 1.1: using it in production needs
a license until it becomes open source in 2030. Touhou Project is © ZUN and Team
Shanghai Alice; this is an unofficial fan work.
