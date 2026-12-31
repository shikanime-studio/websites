# @shikanime-studio/support-sdk

What Support answers, for its own pages and for our other apps. Nothing in here
knows how it answers: that is in [`apps/support`](../../apps/support).

| Entry | Gives |
| --- | --- |
| `./feedback` | `FeedbackRpcs`: opens a ticket with what someone thinks of an app, from any of its pages |
| `./contract` | `SupportRpcs`: what the pages of Support ask its server |

Other apps don't call this themselves. They show `Feedback` of
[`packages/foundation`](../foundation), which does.
