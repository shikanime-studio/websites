---
position: 23
group: Work through a shoot
---

# Rate and filter photos

In the **Library** you can give photos stars, mark them, and show only those you
need. Nothing here deletes a file or changes a picture.

## Rate a photo

Under the photos are five stars, a flag to pick and a sign to reject. They go to
the photo you chose last, or to all that are
[chosen together](./edit-several-photos.md#choose-the-photos). A second press
takes them away.

With a keyboard one key is enough, also in **Edit**:

| Key        | What it does          |
| ---------- | --------------------- |
| `1` to `5` | gives so many stars   |
| `0`        | takes the stars away  |
| `P`        | picks the photo       |
| `X`        | rejects it            |
| `U`        | takes the mark away   |

## Where your ratings go

Fade writes them into your photos, so that Lightroom and other apps show them
too:

- A **JPEG** gets them inside the file, next to what the camera noted.
- A **RAW** file is never changed. Its ratings go in an `.xmp` file beside it,
  as Lightroom does.

The first time, your browser asks whether Fade may change files in the folder.
If you say no, your ratings stay in Fade. Press the warning sign and then
**Allow changes** when you change your mind.

Fade writes only the rating. It then reads the whole photo again, and puts the
old file back if anything else is different. It leaves a photo alone whose notes
are damaged, and tells you so.

A photo has one rating, also when it is in two projects. Ratings stay in Fade,
on this device, for photos in a drive or on another device, and for other kinds
of files, such as PNG or HEIC.

> **Note:** For a moment, your browser needs room for a second copy of the photo
> it writes to. The date that your computer shows for the file changes as well.

## Stars from other apps

Fade shows the stars that a photo already has, from your camera or from another
app, and whether it was picked or rejected there. It reads them in JPEG and RAF
files, and in the `.xmp` files that Lightroom puts beside RAW files.

- For a RAW, the `.xmp` file counts more than the photo.
- What you rate in Fade counts more, until it is in the file.
- A photo or `.xmp` file that is damaged is not believed, and shows no stars.
- Photos in a drive or on another device don't show theirs yet.

In Lightroom Classic, save the ratings into the files first: choose the photos,
then **Metadata** and **Save Metadata to Files**. To see there what you rated in
Fade, use **Read Metadata from Files**.

## Show only some photos

Press **Filter** and choose what to see: a part of the name, stars, marks, what
[Sort](./sort-a-shoot.md) found, whether there are edits, and the kind of file. A
photo needs one of what you choose in each group.

The filter stays on in **Edit**. The funnel beside the row of photos shows all
of them again. So does opening another project.

To go through a shoot quickly, filter by **Not marked** and press `P` or `X`.
Each photo you mark makes room for the next.

## Change the order

**Order** has the photos by name, the date they were taken, stars or
[quality](./sort-a-shoot.md#how-good-a-photo-is).

## Choose many at once

**Choose** has all photos, those that are not chosen yet, and those with
something in common, such as **Picked** or **Not edited**. It only counts photos
that the filter shows.

## What's next

- [Sort a shoot](./sort-a-shoot.md)
- [Edit several photos](./edit-several-photos.md)
- [Export several photos](./export.md#export-several-photos)
