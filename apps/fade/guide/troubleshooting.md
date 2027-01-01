---
position: 52
group: Look things up
---

# Troubleshoot Fade

Most problems come from something that your browser can't do. Fade says so
itself.

## See what needs attention

A panel with a problem has a yellow triangle beside its name, also while it is
folded. In it, a short label says what is wrong, such as **Damaged**. Press the
label to read more, and what helps:

- **Preview** tells of a damaged file, of a folder that Fade may not change,
  and of a project that no longer syncs, such as when Boites is full.
- **Edit** tells of effects that your photo uses and that are switched off, with
  **Switch on**.
- **Export** tells of a drive that you're signed out of, with **Connect again**.

On a phone, the triangle is on the tabs under the photo. Above all photos there
is only the triangle, and you can press it too. If your connection is gone, a
short message says so until it is back.

What can't be used is greyed where it is, with a label such as **Not in this
browser**. Press the label to read why.

## See what is slow or went wrong

**Troubleshooting** notes how Fade is doing, on your own device and only for this
tab. It's a [module](./modules.md), and off until you need it.

1. Press **Ctrl K** or **⌘ K**, and type "troubleshooting". That switches it on
   and opens it beside your photo. Or switch it on in **Modules**. On a phone,
   it's then in **Settings**.
2. Do again what is slow, or what fails.
3. Look at the top. **Nothing is wrong**, or it lists what needs attention, when
   it happened and what helps. Once you did that, or pressed **Dismiss**, it's
   off the list.

Below it, graphs show how Fade is doing. Orange is what went wrong or was slow:

- **The last minute**: what Fade was busy with, one bar for each thing it did.
  Point at a bar to see how long it took.
- **While you drag**: one bar for each time the screen changed. The taller it
  is, the longer the screen stood still. From 50 frames a second it looks
  smooth.
- **Storage**: how much of the room that your browser gives Fade is used.

**Technical details** has the errors and all the times behind it:

- **Errors**: as Fade noted them, the last one first. They are still there after
  a reload, and so is a note when Fade ended in the middle of its work. The last
  ones from before you switched it on are there too.
- **How long things take**: each kind of work, such as `render`, which draws a
  photo. Each mark is one time, further to the right the longer it took, and the
  dot is what is usual.

When you write to us for help, press **Copy report** there. It has all of this
and what your browser can do. It leaves out what your photos show and what they
are called, and shows you the text.

Switch it off in **Modules** when you're done. Its panel and its settings go.

## Photos stop being drawn

Switch on **Troubleshooting** as above, and press **Restart the photo engine**.
The button is orange when Fade noticed it too. The photo is drawn again, and
your edits stay as they are.

## A photo opens, but can't be edited

Your browser has no WebGPU, or it's switched off. Use a
[browser that supports it](./index.md#supported-browsers).

## Photos aren't found

A project finds a photo by its name in the folder.

- **You moved or renamed the folder:** open **Project** beside the photos, or on
  a phone under **Details**, and press **Find the folder**. The edits were never
  lost, and show again.
- **You renamed the file:** give it its old name again. Fade keeps the edits.

## A project has to be reopened

After a refresh, the project that was open comes back with the same photo. Some
browsers need your permission first. Press **Reopen**.

## Photos or edits are gone

Fade keeps edits, and copies of photos you chose one by one, in the storage of
your browser. Clearing the site's data deletes them, and Safari may do so after
seven days in which you don't use Fade. To have them in another place too, [sync
the project](./sync-drive.md).

## A tool is missing

It may be switched off. Look under **Installed** on the page of your
[modules](./modules.md#turn-modules-off). If your photo uses it, press
**Switch on** in the panel **Edit**.

## A photo has a yellow triangle

Something is wrong with that file. Open the photo to read what, or point at the
triangle.

- **It can't be shown**: the file is damaged, or this browser can't open its
  kind, such as HEIC in Chrome. A JPEG of it opens everywhere.
- **Fade can't read the photos of this camera yet**: Fade reads the RAW files of
  [Sony and Fujifilm](./reference.md#files-and-limits). Save the others as JPEG
  with your camera's own app.
- **The sensor data or the lens correction**: see the next part.

Some damage only shows once you open the photo, and the triangle comes then.

## A RAW file looks like the camera's JPEG

Fade shows some RAW files by the JPEG inside them. The label above the photo
says so, and a press on it says why. You can edit such a photo, but dark and
bright parts have less to bring back.

- **The sensor data is damaged**: copy the file from the memory card again.
- **Fade can't read how the data is stored yet**: see
  [Files and limits](./reference.md#files-and-limits). On a Sony camera, choose
  **Lossless Comp (L)**, **Compressed** or **Uncompressed** for the next photos.
- **The photo is too large**: open it on a computer with a stronger graphics card.

When only the lens correction in the file is damaged, Fade shows the photo
without it. Correct the lens by eye with the sliders of **Lens**.
