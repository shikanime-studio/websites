# @shikanime-studio/accounts-sdk

What Accounts answers, for its own pages, for the parts that every app shares,
and for the servers of our other apps. Nothing in here knows how it answers:
that is in [`apps/accounts`](../../apps/accounts).

```ts
import { layer, People } from "@shikanime-studio/accounts-sdk/people";
import { Effect } from "effect";

const accounts = layer({ site: "https://accounts.shikanime.studio" });
const found = (token: string) =>
  Effect.flatMap(People, ({ find }) => find({ token, name: "mika" })).pipe(
    Effect.provide(accounts),
  );
```

| Entry                       | Gives                                                                  |
| --------------------------- | ---------------------------------------------------------------------- |
| `./people`                  | `People`: finds who agreed to it by their name, and invites them       |
| `./handles`                 | `Handles`: who has a handle, and the handle of someone                 |
| `./role`                    | What someone can be in the studio, and the rights that other apps ask about |
| `./roles`                   | `Roles`: what someone is in the studio, what that allows, and whom else |
| `./credit`                  | `Credit`: takes from what someone paid ahead, before work that costs   |
| `./prices`                  | what each use costs                                                    |
| `./own-credit`              | the credit of someone, as Accounts shows it to them                    |
| `./handle`                  | what a handle looks like, and which ones nobody can take               |
| `./news`                    | `NewsRpcs`: the news of every app, for the bell and the settings       |
| `./newsroom`                | `Newsroom`: how the server of an app tells people something            |
| `./one-tap`                 | what the prompt of Accounts and the app around it tell each other      |
| `./scopes`                  | what an app's own token must allow. Scripts of Node.js read it too     |
| `./introduction`            | `IntroductionRpcs`: how a page shows another app who is there          |
| `./introduced`              | `introducedTo`: checks that, on the server of the other app            |
| `./contract`                | `AccountsRpcs`: what the pages of Accounts ask its server              |
| `./devices`, `./email-news` | the parts of it on news by push and by email                           |
| `./usage`                   | `AppUsage`: what someone uses of an app, as Accounts shows it          |
| `./visitor` | `VisitorRpcs`: who is signed in, for the studio's own site; `siteSignIn` |

Other apps use `./people`, `./handles`, `./roles`, `./credit` and `./newsroom`
on their servers only. `People` takes the token that someone allowed. The others
speak in the name of the app, with a token that they get and keep.

Someone who can't be found is a `NobodyFound`, and a handle that nobody has is an
`Option.none()`. When Accounts does not answer, that is an `AppAway`. Telling
people something never fails: what was done stays done.
