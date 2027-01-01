---
position: 7
label: Libraries
---

# Libraries

The apps share these packages. Each has a page with what it's for, how to use
it, its limits, and a reference of everything that it gives. They're part of the
[`websites`](https://github.com/shikanime-studio/websites) repository and aren't
published: an app in it lists one as `workspace:*`.

## Build an app

| Library                                                          | Use it to                                                                 |
| ---------------------------------------------------------------- | ------------------------------------------------------------------------- |
| [config](../../../../../packages/config/README.md)               | build, check and test a workspace like the others                         |
| [foundation](../../../../../packages/foundation/README.md)       | sign people in, keep data on the device, start a page                     |
| [sdk](../../../../../packages/sdk/README.md)                     | call our own services                                                     |
| [accounts-sdk](../../../../../packages/accounts-sdk/README.md)   | find people and handles in Accounts, and tell people something            |
| [fade-sdk](../../../../../packages/fade-sdk/README.md)           | what the pages of Fade ask its server                                     |
| [transfert-sdk](../../../../../packages/transfert-sdk/README.md) | send files with a link, or read what is behind one                        |
| [links-sdk](../../../../../packages/links-sdk/README.md)         | see what the pages of Links ask its server, and bring it something to add |
| [sorties-sdk](../../../../../packages/sorties-sdk/README.md)     | see what the pages of Sorties ask its server, and what other apps may     |
| [boites-sdk](../../../../../packages/boites-sdk/README.md)       | keep files in Boites, for someone or for an app                           |
| [reiya-sdk](../../../../../packages/reiya-sdk/README.md)         | ask Reiya about conventions                                               |
| [design](../../../../../packages/design/README.md)               | give it the studio's look, words and settings                             |
| [offline](../../../../../packages/offline/README.md)             | open it without a connection                                              |
| [flags](../../../../../packages/flags/README.md)                 | turn a feature on without a new deployment                                |
| [icons](../../../../../packages/icons/README.md)                 | draw its icons from its mark                                              |
| [platform](../../../../../packages/platform/README.md) | keep its rows, on Cloudflare or in a test |
| [plugins](../../../../../packages/plugins/README.md)             | make it of parts that start and stop while it runs                        |
| [modules](../../../../../packages/modules/README.md) | let people add modules in JavaScript, and ask before one gets at something |
| [std](../../../../../packages/std/README.md)                     | write a file's size, sort names, take a digest                            |
| [devtools](../../../../../packages/devtools/README.md)           | look inside it while you develop                                          |
| [guide](../../../../../packages/guide/README.md)                 | give it a guide that opens without a connection                           |
| [markdown](../../../../../packages/markdown/README.md)           | show pages written in Markdown                                            |
| [email](../../../../../packages/email/README.md)                 | write an email and send it once                                           |
| [telemetry](../../../../../packages/telemetry/README.md)         | log what goes wrong in a Worker, without private data                     |
| [harness](../../../../../packages/harness/README.md)             | let a model work with the tools of an app                                 |

The [design system](../../design/index.md) shows every component of `design`.

## Work with files and photos

| Library                                                | Use it to                                       |
| ------------------------------------------------------ | ----------------------------------------------- |
| [vfs](../../../../../packages/vfs/README.md)           | read and write files, wherever they are         |
| [preview](../../../../../packages/preview/README.md)   | show a file of any kind                         |
| [images](../../../../../packages/images/README.md)     | read, edit and draw photos                      |
| [encoders](../../../../../packages/encoders/README.md) | write a photo as JPEG XL or AVIF                |
| [people](../../../../../packages/people/README.md)     | find the people in a photo                      |
| [effects](../../../../../packages/effects/README.md)   | turn an effect that someone wrote into a shader |
| [mcp](../../../../../packages/mcp/README.md)           | let an assistant use an app that is open        |
| [companion](../../../../../packages/companion/README.md) | let Codex or Claude answer in an app, and a camera send photos|

## How these pages are made

Each page is the `README.md` of its package. Its reference comes from the code
and the comments in it, each time this site is built. To correct a page, change
the README or the comment.

## Learn more

- [How the apps are built](../shared-parts.md)
- [Write documentation](../../contributing/documentation.md)
