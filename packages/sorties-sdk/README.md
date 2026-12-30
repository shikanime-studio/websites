# @shikanime-studio/sorties-sdk

What Sorties answers. Nothing in here knows how it answers: that is in
[`apps/sorties`](../../apps/sorties).

```ts
import { SortiesRpcs } from "@shikanime-studio/sorties-sdk/contract";
```

| Entry | Gives |
| --- | --- |
| `./contract` | `SortiesRpcs`: what the pages of Sorties ask its server |
| `./live` | `LiveRpcs`: what a page and the room of a sortie say over one socket, on the day |

No other app asks Sorties for anything yet. Once one does, what it may ask gets
an entry of its own, as
[AGENTS.md](../../AGENTS.md#the-sdk-of-an-app) says.
