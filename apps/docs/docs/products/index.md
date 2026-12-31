---
position: 1
label: Overview
---

# Products

Shikanime Studio makes web apps and a game. The apps share one
[account](./identity-mesh.md), work without a connection, and live in one
repository, [`websites`](https://github.com/shikanime-studio/websites).

## Apps

| App                               | What it's for                            | Start here                                                |
| --------------------------------- | ---------------------------------------- | --------------------------------------------------------- |
| [Fade](./fade/index.md)           | editing photos, RAW and JPEG             | [Edit a first photo](https://fade.shikanime.studio/guide/get-started)               |
| [Transfert](./transfert/index.md) | sending files with a link that expires   | [Send files](https://transfert.shikanime.studio/guide/get-started)                  |
| [Sorties](./sorties/index.md)     | planning to go out together, on one link | [Plan an outing](https://sorties.shikanime.studio/guide/get-started)                |
| [Reiya](./reiya/index.md)         | merch, artists and conventions           | [Browse the gallery](https://reiya.shikanime.studio/guide) |
| [Accounts](./accounts/index.md)   | one sign-in for every app                | [Sign in](https://accounts.shikanime.studio/guide/sign-in)                   |
| [Studio site](./www/index.md)     | what the studio is and makes             | [shikanime.studio](https://shikanime.studio)              |
| [Links](./links/index.md)         | pages of links                           | [Find a page](./links/index.md#find-a-page)               |
| [Docs](./docs/index.md)           | this site                                | [Find your way](./docs/index.md#find-your-way)            |

## Behind the apps

[Boites](./boites/index.md) keeps people's files, for its own page and for the
other apps. It is not live yet.

[Support](./support/index.md) takes what people say about the apps, and shows it
to the admins. It is not live yet.

## Game

[Hakurei](./hakurei/index.md) is an online tactical game in the world of Touhou.
For now, you play it from the code. Its [site](./hakurei/develop.md) has a look
of its own.

## What every app does

- **Opens without a connection.** It shows what it last read. Fade works on the
  photos on your device, and in Sorties and Transfert, what you do is sent
  later. Elsewhere, a change needs a connection.
- **Can be installed.** In the menu of your browser, choose **Install** or **Add
  to Home screen**.
- **Speaks your language.** Press the globe in the header for the language,
  and the half-filled circle for the theme. On a phone, both are behind the key
  with the two sliders. The other apps follow. Docs is in English only.
- **Keeps its own data.** Signing out erases what an app kept on your device.

## Build the apps

| To learn                                   | Read                                                      |
| ------------------------------------------ | --------------------------------------------------------- |
| what the apps share, and how they're made  | [How the apps are built](./shared-parts.md)               |
| what a component looks like, and when to use it | [Design system](../design/index.md)                  |
| what a shared package gives                | [Libraries](./libraries/index.md)                         |
| how one account works in every app         | [Sign-in](./identity-mesh.md)                             |
| what each app stores, and what links them  | [Databases](./databases.md)                               |
| where they run, and how a merge gets there | [Hosting on Cloudflare](./cloudflare.md)                  |
| how to change one                          | its **Develop** page, such as [Fade's](./fade/develop.md) |
