# @shikanime-studio/reiya-sdk

What Reiya answers, for its own pages and for our other apps. Nothing in here
knows how it answers: that is in [`apps/reiya`](../../apps/reiya).

```ts
import {
  Conventions,
  layer,
} from "@shikanime-studio/reiya-sdk/conventions";
import { Effect } from "effect";

const reiya = layer({ site: "https://reiya.shikanime.studio" });
const found = Effect.flatMap(Conventions, ({ find }) =>
  find("japan-expo-paris-2027"),
).pipe(Effect.provide(reiya));
```

| Entry | Gives |
| --- | --- |
| `./conventions` | `Conventions`: finds a convention by its slug, for any app |
| `./contract` | `ReiyaRpcs`: what the pages of Reiya ask its server |

Other apps use `./conventions` only. It has fewer fields than what Reiya's own
pages get, so Reiya can change the rest without breaking them.

A convention that Reiya does not know is an `Option.none()`. When Reiya does not
answer, or not with a convention, that is an `AppAway`.
