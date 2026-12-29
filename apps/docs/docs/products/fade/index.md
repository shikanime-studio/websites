---
sidebar_position: 10
sidebar_label: Fade
---

# Fade

Fade is a photo editor that runs in your browser. It gathers your photos in
projects, develops JPEG and Fujifilm RAW files on your graphics card, and
exports the result. Your photos stay on your computer, unless you sync a project
or let an assistant see them.

Open Fade at [fade.shikanime.studio](https://fade.shikanime.studio).

## What you can do

| Task                                                       | Guide                                                  |
| ---------------------------------------------------------- | ------------------------------------------------------ |
| Edit and export a first photo                              | [Get started](./get-started.md)                        |
| Keep the photos of a shoot together                        | [Organize photos in projects](./guides/projects.md)    |
| Change light and color, in the whole photo or a part of it | [Edit a photo](./guides/edit-photos.md)                |
| Give photos stars, and show only some of them              | [Rate and filter photos](./guides/choose-photos.md)    |
| Find the best photos of a shoot                            | [Sort a shoot](./guides/sort-a-shoot.md)               |
| Smooth skin, brighten eyes, add makeup                     | [Retouch people](./guides/retouch-people.md)           |
| Remove a stand, a cable or a passer-by                     | [Remove an object](./guides/edit-photos.md#remove-an-object) |
| Push in a waist, or make eyes larger                       | [Change a shape by hand](./guides/edit-photos.md#change-a-shape-by-hand) |
| Make a face slimmer, or a smile wider                      | [Change the shape of faces](./guides/retouch-people.md#change-the-shape-of-faces) |
| Make shoulders wider, or a waist slimmer                   | [Change the shape of bodies](./guides/retouch-people.md#change-the-shape-of-bodies) |
| Change or blur the backdrop                                | [Change the backdrop](./guides/retouch-people.md#change-the-backdrop) |
| Give several photos the same edits                         | [Edit several photos](./guides/edit-several-photos.md) |
| Return to an earlier edit, or try another one              | [Go back to a version](./guides/versions.md)           |
| See or continue from what you exported                     | [Return to an export](./guides/releases.md)            |
| Save the result as a file                                  | [Export photos](./guides/export.md)                    |
| Work on two devices                                        | [Sync with a drive](./guides/sync-drive.md)            |
| Edit photos that others share with you                     | [Work on a shared project](./guides/shared-projects.md) |
| Let Claude or another assistant look at your photos        | [Connect an assistant](./guides/assistant.md)          |
| Draw photos with an effect that you or others wrote | [Add your own effects](./guides/add-effects.md) |
| Add effects that others made, or switch tools off | [Add and manage plugins](./guides/plugins.md) |

## Supported browsers

Editing needs a browser with WebGPU. Without it, you can still look at a photo.
The numbers are the first version that works.

| Browser                           | Edit photos            | Open and save to folders | Export as WebP |
| --------------------------------- | ---------------------- | ------------------------ | -------------- |
| Chrome and Edge on a computer     | 113                    | 86                       | 79             |
| Chrome on Android                 | 121                    | 132                      | 69             |
| Safari, and any browser on an iPhone | 26                  | no                       | no             |
| Firefox on a computer             | 141, on some computers | no                       | 105            |
| Firefox on Android                | no                     | no                       | 105            |

Without folders, you [choose photos](./guides/projects.md#work-without-folders)
one by one or several at once, and exports go to your downloads.

What your browser can't do is greyed out, with the reason next to it. To test
yours, see
[Check your browser](./troubleshooting.md#check-your-browser).

## Your photos and your data

- **Your files are never changed.** Fade keeps edits apart from the photos, in
  this browser. Another browser doesn't see them unless you sync, and clearing
  the site's data deletes them.
- **Nothing is uploaded by default.** Photos leave your computer only when you
  [sync a project](./guides/sync-drive.md),
  [send them to a shared one](./guides/shared-projects.md) or
  [connect an assistant](./guides/assistant.md).
- **Signing in is optional.** It shows your name and picture, and nothing else.
- **Visits are recorded only when you say yes**, with Mixpanel. Fade asks once,
  and you can change your answer in **Settings**. Your photos, and all texts on
  the page, are left out.

## Learn more

- [Reference](./reference.md): every tool, scope and shortcut
- [Troubleshooting](./troubleshooting.md): when something doesn't work
- [Fade architecture](./architecture.md): how it's built, and why
- [Develop Fade](./develop.md): run it and change it
