---
position: 52
group: Look things up
---

# Troubleshoot Fade

Start with a check of your browser. Most problems come from something it can't
do.

## Check your browser

Fade tests each thing that it needs, on your own device.

1. Open **Settings** and go to **Compatibility**. **See what works**, on the
   page of your projects and next to a photo without its edits, leads there too.
2. Under **This browser**, what works is green and what doesn't is red. Read
   what to do about the red ones.
3. Optional: under **Other browsers**, see what the others can do, and from
   which version.

When you ask for help, press **Copy report**. It has the list and the version of
your browser, and nothing about your photos.

A yellow triangle with **Doesn't work here**, beside a greyed button, says what
your browser can't do there and what helps. Press it to read it.

A warning that you close stays closed, until something else stops working.

## See what is slow or went wrong

Fade notes how it is doing while you use it, on your own device and only for
this tab.

1. Open the search with **Ctrl K** or **⌘ K** and choose **Troubleshooting**, or
   turn on **Show in the editor** in **Settings**. On a phone, read it in
   **Settings**, under **Troubleshooting**.
2. Do again what is slow, or what fails.
3. Read the answers:
   - **What went wrong**: errors, the last one first. They are still there after
     a reload, and so is a note when Fade ended in the middle of its work.
   - **While you drag**: how often the screen changed. From 50 frames a second
     it looks smooth.
   - **How long things take**: each kind of work, such as `render`, which draws
     a photo.

When you ask for help, press **Copy report** there. It has all of this and what
your browser can do. It leaves out what your photos show and what they are
called, and shows you the text.

## Photos stop being drawn

Under **Troubleshooting**, press **Restart the photo engine**. The photo is
drawn again, and your edits stay as they are.

## A photo opens, but can't be edited

Your browser has no WebGPU, or it's switched off. Use a
[browser that supports it](./index.md#supported-browsers).

## Photos aren't found

A project finds a photo by its name in the folder.

- **You moved or renamed the folder:** under **Project** in the **Library**,
  press **Find the folder**. The edits were never lost, and show again.
- **You renamed the file:** give it its old name again. Fade keeps the edits.

## A project asks to be reopened

After a refresh, the project that was open comes back with the same photo. Some
browsers want to ask you first. Press **Reopen**.

## Photos or edits are gone

Fade keeps edits, and copies of photos you chose one by one, in the storage of
your browser. Clearing the site's data deletes them, and Safari may do so after
seven days in which you don't use Fade. To have them in another place too, [sync
the project](./sync-drive.md).

## A tool is missing

It may be switched off. Look under **Installed** on the page of your
[plugins](./plugins.md#switch-tools-off), or switch it on again from the
message above the tools.

## A RAW file looks like the camera's JPEG

Fade shows some RAW files by the JPEG inside them. See
[Files and limits](./reference.md#files-and-limits).
