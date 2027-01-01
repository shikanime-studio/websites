---
position: 1
label: Overview
---

# Products

Shikanime Studio makes web apps and a game. The apps share one
[account](./identity-mesh.md), work without a connection, and live in one
repository, [`websites`](https://github.com/shikanime-studio/websites).

## Apps

| App                               | What it's for                              | Start here                                                            |
| --------------------------------- | ------------------------------------------ | --------------------------------------------------------------------- |
| [Fade](./fade/index.md)           | editing photos, RAW and JPEG               | [Edit a first photo](https://fade.shikanime.studio/guide/get-started) |
| [Transfert](./transfert/index.md) | sending files with a link that expires     | [Send files](https://transfert.shikanime.studio/guide/get-started)    |
| [Sorties](./sorties/index.md)     | planning to go out together, on one link   | [Plan an outing](https://sorties.shikanime.studio/guide/get-started)  |
| [Reiya](./reiya/index.md)         | merch, artists and conventions             | [Browse the gallery](https://reiya.shikanime.studio/guide)            |
| [Boites](./boites/index.md)       | keeping folders and files, on every device | [Add a first file](https://boites.shikanime.studio/guide/get-started) |
| [Accounts](./accounts/index.md)   | one sign-in for every app                  | [Sign in](https://accounts.shikanime.studio/guide/sign-in)            |
| [Studio site](./www/index.md)     | what the studio is and makes               | [shikanime.studio](https://shikanime.studio)                          |
| [Links](./links/index.md)         | all your links on one page                 | [Make your page](https://links.shikanime.studio/guide)                |
| [Docs](./docs/index.md)           | this site                                  | [Find your way](./docs/index.md#find-your-way)                        |

## Game

[Hakurei](./hakurei/index.md) is an online tactical game in the world of Touhou.
For now, you play it from the code. Its [site](./hakurei/develop.md) has a look
of its own.

## What every app does

- **Opens without a connection.** It shows what it last read. Fade works on the
  photos on your device, and in Sorties and Transfert, what you do is sent
  later. Elsewhere, a change needs a connection.
- **Can be installed.** Press the key with the two sliders in the header, then
  **Install**. It is there in Chrome and Edge. Elsewhere, look in the menu of
  your browser.
  Who comes back on another day is asked once.
- **Speaks your language.** Press the key with the two sliders in the header for
  the language and the theme. The other apps follow. Docs is in English only.
- **Signs out with the others.** Signing out of one app signs you out of all of
  them in that browser. Your other devices stay signed in.
- **Keeps its own data.** Signing out erases what an app kept on your device.

## Build the apps

| To learn                                        | Read                                                      |
| ----------------------------------------------- | --------------------------------------------------------- |
| what the apps share, and how they're made       | [How the apps are built](./shared-parts.md)               |
| what a component looks like, and when to use it | [Design system](../design/index.md)                       |
| what a shared package gives                     | [Libraries](./libraries/index.md)                         |
| how one account works in every app              | [Sign-in](./identity-mesh.md)                             |
| what each app stores, and what links them       | [Databases](./databases.md)                               |
| where they run, and how a merge gets there      | [Hosting on Cloudflare](./cloudflare.md)                  |
| how to change one                               | its **Develop** page, such as [Fade's](./fade/develop.md) |
