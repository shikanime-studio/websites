# @shikanime-studio/sdk

How to call our own services, for the pages and the servers of our apps, and for
the packages above it. It shows nothing: what people see of it is in
[`foundation`](../foundation), and general helpers are in [`std`](../std).

A service is a contract in Effect RPC, so a call has its types from the server
that answers it, its errors included. What someone lets an app do in another one
is a scope, and it stays between those two.

```ts
import { askApp } from "@shikanime-studio/sdk/ask";
import { siteOf } from "@shikanime-studio/sdk/site";
```

What one app answers is in its own SDK, such as
[`accounts-sdk`](../accounts-sdk) and [`reiya-sdk`](../reiya-sdk).

| Entry | Gives |
| --- | --- |
| `./site`           | `siteOf`: where an app lives, in development and deployed                       |
| `./scopes`  | What an app can let the others do for someone, and the names of it              |
| `./caller`  | `callersOf`: who allowed the app that calls, from its token                     |
| `./ask`     | `askApp`: how the server of one app calls another, in Effect RPC                |
| `./own-token` | `ownToken`: the token of an app that speaks in its own name                   |
| `./sending` | `SendingRpcs`: sending files with Transfert                                     |
| `./subjects` | `SubjectRpcs`, `Subjects`: the card of what a sortie is about, in any app |
| `./handover` | `HandoverRpcs`: how an app leaves files with Transfert, in the browser           |
| `./transfer` | What a transfer is, and its limits. For pages too                               |
| `./details` | `DetailsSchema`: what can be said of a link: its name, its end, its password |
| `./recipients` | `Recipient`, `EmailLink`: whom a link is emailed to, and how that went |
| `./session` | `SignedIn`, `CurrentUser`: who is asking, in what an app answers its pages |
| `./usage` | `UsageRpcs`: what someone uses of an app, which Accounts asks |
| `./usage-server` | `answerUsage`: what an app answers at `/rpc/usage` |
| `./rpc-server`     | `answerRpc`: answers a call with the app's handlers                             |
| `./rpc-client`     | `studioRpc`: how the app's pages and loaders make that call                     |
| `./copies`         | `Copies.device`, `Copies.deviceFirst`: what was read stays on the device        |
| `./projects` | `ProjectsRpcs`: the projects of someone, and who is in them |
| `./project-calls` | `ProjectCalls`: the projects that Fade keeps |
| `./accounts-client` | `AccountsClient`: how an app is known to Accounts |
| `./not-authorized`, `./too-fast` | what any service can refuse with |

`./rpc-server`, `./usage-server`, `./caller` and `./project-roles` are for
servers. Don't import them in a page: they would end up in what browsers load.
