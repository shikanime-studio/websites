# @shikanime-studio/fade-sdk

What the pages of Fade ask its server, for both sides. Nothing in here knows how
it answers: that is in [`apps/fade`](../../apps/fade).

```ts
import { mayInProject } from "@shikanime-studio/fade-sdk/roles";

const isEditing = mayInProject(project.role, { photo: ["edit"] });
```

| Entry | Gives |
| --- | --- |
| `./contract` | `FadeRpcs`: every call, with what it takes and gives |
| `./project` | what a project is, and what can go wrong with one |
| `./roles` | what each person may do in a project |
| `./shared-module` | the effects and presets that people share by link or on the marketplace |

No other app uses it, so Fade can change it on any day.
