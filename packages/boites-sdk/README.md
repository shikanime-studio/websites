# @shikanime-studio/boites-sdk

What Boites answers, for its own page and for our other apps. Nothing in here
knows how it answers: that is in [`apps/boites`](../../apps/boites).

```ts
import * as Files from "@shikanime-studio/boites-sdk/files";
import { Vfs } from "@shikanime-studio/vfs";
import { Effect } from "effect";

const files = Files.layer({ site: "https://boites.shikanime.studio", token });
const entries = Effect.flatMap(Vfs, (vfs) => vfs.list(vfs.root)).pipe(
  Effect.provide(files),
);
```

`token` is an Effect that gives what Accounts gave the app, for someone who let
it keep files. It runs before each call, so it can renew the token.

A server adds `isTraced: true`. The trace in Boites then says which one of the
app it belongs to. A page can't: Boites takes no such headers from pages.

| Entry | Gives |
| --- | --- |
| `./files` | the files of someone, or of a box, as a `Vfs` of `packages/vfs` |
| `./boxes` | `Boxes`: every call an app may make, and what they say. `keptUrl`: where a browser gets a file that an app keeps |
| `./contract` | `BoitesRpcs`: what else the page of Boites asks its server |

Other apps leave `./contract` alone. Boites can change it on any day.

Calls go as bytes, since most of what they carry is files. When Boites does not
answer, or not with what was asked, that is an `Unavailable` of `packages/vfs`,
as for every other place for files.
