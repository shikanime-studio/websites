# @shikanime-studio/fade-sdk

What Fade answers, for its own pages and for our other apps. Nothing in here
knows how it answers: that is in [`apps/fade`](../../apps/fade).

```ts
import { layer, Projects } from "@shikanime-studio/fade-sdk/projects";
import { Effect } from "effect";

const fade = layer({ site: "https://fade.shikanime.studio" });
const shared = Effect.flatMap(Projects, ({ list }) => list({ token })).pipe(
  Effect.provide(fade),
);
```

`token` is what Accounts gave the app, for someone who let it see their
projects.

| Entry | Gives |
| --- | --- |
| `./projects` | `Projects`: the projects of someone, new ones, and what was sent from them |
| `./project` | what a project is, and what can go wrong with one |
| `./roles` | what each person may do in a project |
| `./releases` | the finished photos of a project that went out with a link |
| `./take-link` | where Fade takes in the photos of a link of Transfert |
| `./shared-module` | the effects and presets that people share on the marketplace |
| `./contract` | `FadeRpcs`: what the pages of Fade ask its server |

Other apps leave `./contract` alone. Fade can change it on any day.

When Fade does not answer, or not with a project, that is an `AppAway`.
