---
position: 2
---

# Inference

Anything that needs an AI model asks one gateway. It speaks the same API as
OpenAI, and decides who answers: a model at home, or a provider.

```mermaid
flowchart LR
  C[Agents, Honcho, tools] -->|model name| G[Envoy AI Gateway]
  G --> GU[Gufo: large model]
  G --> LL[llama.cpp: embeddings]
  G --> WH[whisper.cpp: speech]
  G --> P[Providers]
  G --> MCP[MCP servers]
  GU --> A[kushira, sashina]
  LL & WH --> B[krensha, kirvesh, tulvash]
```

Clients have one key, for the gateway. Only the gateway has the keys of the
providers.

## Which model answers

A client names a model by its family, such as `z-ai/glm-latest`, and the gateway
maps that to the current version. Upgrading a model is one change in the
gateway, and no client changes.

Each name has a list of places, tried in order. Some examples:

| Name                            | First                 | Then                                         |
| ------------------------------- | --------------------- | -------------------------------------------- |
| `mistralai/mistral-nano-latest` | Gufo, at home         | Mistral, then general providers              |
| `openai/whisper-large-latest`   | whisper.cpp, at home  | providers with a Whisper model               |
| `shikanime/flash-auto`          | Z.ai's fast model     | Mistral, Gufo, DeepSeek, general providers   |
| `shikanime/pro-auto`            | Z.ai's large model    | the same                                     |
| `shikanime/free-auto`           | free models           | Gufo                                         |

The general providers, Nous and OpenRouter, sell access to many models. The list
of names is in
[`apps/inference`](https://github.com/shikanime-labs/manifests/tree/main/apps/inference).

## The local models

| Engine      | Model                 | Copies                            | Used for        |
| ----------- | --------------------- | --------------------------------- | --------------- |
| Gufo        | Mistral 5 Nano        | 2, one on each MS-S1 Max          | text and images |
| llama.cpp   | Qwen3 Embedding 4B    | 1, on a UM880 Plus                | embeddings      |
| whisper.cpp | Whisper large-v3-turbo | 1, on a UM880 Plus               | speech to text  |

- **A conversation stays on one copy.** Each copy of Gufo remembers the
  conversations it has read, so the gateway sends the next message to the same
  one. The client only has to send a session header.
- **Memory sets the size of a model.** On the MS-S1 Max the graphics chip uses
  the machine's own memory, and most of it is reserved for Gufo.

> **Caution:** Local first isn't a promise. When the machine is busy or off, the
> request goes to a provider. Don't send what must not leave home, unless the
> model that you name has no provider.

## Tools

The gateway also serves tools, over MCP. A client needs only its key for the
gateway, except where the table says more:

| Server     | Lets an agent                                       |
| ---------- | --------------------------------------------------- |
| Kubernetes | read what runs in the cluster, but not its secrets  |
| Flux       | see whether Git has been applied                    |
| Grafana    | read dashboards, metrics and logs                   |
| GitHub     | read repositories, with the agent's own GitHub token |
| Honcho     | use its [memory](./agents.md#memory), with its own token |
| Z.ai       | search the web and read pages                       |

The first four can only read.

## What's next

- [Add a model](./guides/add-a-model.md)
- [Agents](./agents.md): who asks the most
