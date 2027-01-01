# @shikanime-studio/transfert-sdk

What Transfert answers, for its own pages and for our other apps. Nothing in
here knows how it answers: that is in [`apps/transfert`](../../apps/transfert).

```ts
import { layer, Sending } from "@shikanime-studio/transfert-sdk/sending";
import { Effect } from "effect";

const transfert = layer({ site: "https://transfert.shikanime.studio" });
const link = Effect.flatMap(Sending, ({ open }) =>
  open({ token, title: "Photos", files: [{ name: "a.jpg", size: 1024 }] }),
).pipe(Effect.provide(transfert));
```

`token` is what Accounts gave the app, for someone who let it send files.

| Entry | Gives |
| --- | --- |
| `./sending` | `Sending`: a new link, its files, sending it to people, and taking it back |
| `./links` | `LinkRpcs`: what is behind a link, for whoever has it |
| `./handover` | `HandoverRpcs`: how an app leaves files with Transfert, in the browser |
| `./transfer` | what a transfer is, its limits, and its addresses. For pages too |
| `./details` | what can be said of a link: its name, its end, its password |
| `./recipients` | whom a link is sent to, by email or by handle, and how that went |
| `./requests` | `RequestRpcs`: asking others for files, on the pages of Transfert |
| `./contract` | `TransfertRpcs`: what else the pages of Transfert ask its server |

Other apps leave `./requests` and `./contract` alone. Transfert can change them
on any day. Both ends of a hand-over are in `packages/foundation`.

When Transfert does not answer, or not with a link, that is an `AppAway`.
