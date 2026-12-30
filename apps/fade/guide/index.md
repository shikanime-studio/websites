---
position: 0
label: Overview
---

# Fade

Fade is a photo editor in your browser. Make a single photo look right, or take
a whole shoot from the memory card to the photos you send. It opens JPEG and
Fujifilm RAW files. Your photos stay on your device, unless you choose to share
them.

Open Fade at [fade.shikanime.studio](https://fade.shikanime.studio). This guide is
always there: press **Guide** at the top of the window. On a phone, it is
behind the name **Fade**.

![Fade with a photo open, its steps under it and the tools beside it.](./images/editing.webp)

## What you can do

### Begin

- [Get started](./get-started.md): edit and export a first photo in five minutes
- [Find your way around](./find-your-way.md): where things are, and what
  they are called
- [Organize photos in projects](./projects.md): keep the photos of a shoot
  together

### Make a photo better

- [Fix a photo](./fix-a-photo.md) that is too dark, flat, yellow or
  crooked
- [Edit a photo](./edit-photos.md): every way to change light and color,
  in all of it or a part
- [Use presets](./presets.md): try many styles on your photo, or save your own
- [Ask for an edit](./ask.md): say what you want, and have the sliders moved
- [Retouch people](./retouch-people.md): skin, eyes, teeth, makeup, hair, faces,
  the shape of bodies, and what is behind them
- [Remove an object](./edit-photos.md#remove-an-object), such as a cable
  or a passer-by
- [Change a shape by hand](./edit-photos.md#change-a-shape-by-hand), such
  as a sleeve or a wig
- [Go back to a version](./versions.md), or try something else beside it

### Work through a shoot

- [Finish a shoot](./finish-a-shoot.md), from the first look to the
  photos you send
- [Sort a shoot](./sort-a-shoot.md): find the best photos, and those that
  are spoiled
- [Rate and filter photos](./choose-photos.md): give stars, and show only
  some of them
- [Edit several photos](./edit-several-photos.md) in the same way
- [Export photos](./export.md) as files, and
  [return to an export](./releases.md)

### Work with others and on other devices

- [Sync with a drive](./sync-drive.md) to continue elsewhere
- [Share a project](./share-projects.md): invite people, and choose what they
  may do
- [Work on a shared project](./shared-projects.md) with others
- [Connect an assistant](./assistant.md) such as Claude, to look at your
  photos or edit them

### Make Fade yours

- [Customize Fade](./customize.md): the panels, the language and the theme
- [Add and manage plugins](./plugins.md): more effects, and tools you
  don't need
- [Add your own effects](./add-effects.md)

## Supported browsers

Editing needs a browser with WebGPU. Without it, you can still look at a photo.
The numbers are the first version that works.

| Browser                              | Edit photos            | Open and save to folders | Export as WebP |
| ------------------------------------ | ---------------------- | ------------------------ | -------------- |
| Chrome and Edge on a computer        | 113                    | 86                       | 79             |
| Chrome on Android                    | 121                    | 132                      | 69             |
| Safari, and any browser on an iPhone | 26                     | no                       | no             |
| Firefox on a computer                | 141, on some computers | no                       | 105            |
| Firefox on Android                   | no                     | no                       | 105            |

Without folders, you [choose photos](./projects.md#work-without-folders)
one by one or several at once, and exports go to your downloads.

What your browser can't do is greyed out, with the reason next to it. To test
yours, see
[Check your browser](./troubleshooting.md#check-your-browser).

## Your photos and your data

- **Your files are never changed.** Fade keeps edits apart from the photos, in
  this browser. Another browser doesn't see them unless you sync, and clearing
  the site's data deletes them.
- **Nothing is uploaded by default.** Photos leave your computer only when you
  [sync a project](./sync-drive.md),
  [send them to a shared one](./shared-projects.md) or
  [connect an assistant](./assistant.md). If you
  [ask for an edit](./ask.md) through OpenRouter or with a key of your own, your
  words and where the sliders are go to the provider, and the photo does not.
- **Signing in is optional.** It shows your name and picture, and nothing else.
- **Visits are recorded only when you say yes**, with Mixpanel. Fade asks once,
  and you can change your answer in **Settings**. Your photos, and all texts on
  the page, are left out.
- **When a page breaks, we are told.** The kind of the error, where in our code
  and your browser are sent, and nothing about your photos.

## Learn more

- [Reference](./reference.md): every tool, scope and shortcut
- [Troubleshooting](./troubleshooting.md): when something doesn't work
- [How Fade is built](https://docs.shikanime.studio/products/fade/), for
  developers
