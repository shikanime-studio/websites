# @shikanime-studio/sorties-sdk

What Sorties answers. Nothing in here knows how it answers: that is in
[`apps/sorties`](../../apps/sorties).

```ts
import { SortiesRpcs } from "@shikanime-studio/sorties-sdk/contract";
```

| Entry          | Gives                                                                                                                         |
| -------------- | ----------------------------------------------------------------------------------------------------------------------------- |
| `./contract`   | `SortiesRpcs`: what the pages of Sorties ask its server                                                                       |
| `./about`      | `About`, `AboutRpcs`: someone's sorties about a thing of the app that asks, such as a convention                              |
| `./files`      | `Files`, `FilesRpcs`: sends files to everyone on a sortie, from another app                                                   |
| `./plans`      | `Plans`, `PlansRpcs`: plans a sortie in someone's name, from another app                                                      |
| `./invitation` | `Invitations`, `InvitationRpcs`: what the link of a sortie says to whoever has it, and `tokenOfLink`, which knows such a link |
| `./live`       | `LiveRpcs`: what a page and the room of a sortie say over one socket, on the day                                              |
