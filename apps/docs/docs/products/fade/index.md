---
sidebar_position: 10
sidebar_label: Fade
---

# Fade

Fade develops photos in the browser. It opens a folder on your computer, draws
JPEG and Fujifilm RAW files on your graphics card, and exports the result. The
photos stay on your computer, unless you let an assistant see them.

Open it at [fade.shikanime.studio](https://fade.shikanime.studio).

## What you need

- A browser with WebGPU. Chrome and Edge can also open a folder. In the others
  you choose photos one by one, or several at once.
- Without WebGPU a photo can still be looked at, but not edited.

## Open a folder

Press **Open Folder** and choose one. Files with the same name and another
extension, such as `DSC1.RAF` and `DSC1.JPG`, are grouped: the filmstrip shows
one of them, and the panel lists the others under **Grouped Files**.

| Key       | What it does            |
| --------- | ----------------------- |
| `→` / `←` | next, previous photo    |
| `Home`    | first photo             |
| `End`     | last photo              |
| `+` / `-` | zoom in, zoom out       |
| `z`       | whole photo or 100%     |

Double-click a photo to see it alone on the screen.

After a refresh, the folder that was open last comes back with the same photo.
When your browser wants to ask first, press **Reopen folder**. Fade remembers
one folder.

### Without folders

Safari and Firefox can't open a folder, and neither can any browser on the
iPhone. There the button says **Choose photos**, and later **Add photos**. Fade
copies them into the storage your browser has for it, so they are still there
on your next visit. The photos are not sent anywhere.

- To take a copy away, press **Remove from this browser** under its details. The
  photo you chose it from stays where it is.
- They are copies: keep the originals. Clearing the site's data deletes them,
  and Safari may do so by itself after seven days in which you don't use Fade.
- On an iPhone and in Safari this needs version 26 or later.

## Edit

The panel on the right holds the tools.

| Section             | What it does                                                    |
| ------------------- | --------------------------------------------------------------- |
| Crop                | sides, shape, straightening, quarter turns, mirroring           |
| Retouch             | heals spots, or copies another place over them                  |
| Overlays            | edits that show in one part: a linear or radial gradient, or painted by hand |
| Presets             | four built-in looks, and those you save                         |
| Copy to other photos | takes the edits of one photo to the photos you chose            |
| Lens                | distortion, dark corners and color fringes, from the RAW file's own data |
| Light               | exposure, contrast, highlights, shadows, whites, blacks         |
| Curve               | tone curve, for all channels or one                             |
| Color               | temperature, tint, vibrance, saturation, hue                    |
| Color mixer         | hue, saturation and brightness of eight ranges of color         |
| Color tone          | tints for shadows, midtones and highlights                      |
| Vignette, Grain     | effects of a lens and of film                                   |
| Noise reduction, Presence, Sharpening | detail, clarity and dehaze                    |
| Pixel sort          | sorts runs of pixels by brightness                              |

To copy edits, press `Ctrl`+`Shift`+`C` (`Cmd` on a Mac), choose photos in the
filmstrip by clicking them with `Ctrl` or `Shift` held, and press
`Ctrl`+`Shift`+`V`. The crop and the healed spots only go along when you ask
for them.

## On a phone

The tools are tabs at the foot of the screen. One opens under the photo at a
time, and a second tap on its tab closes it. Swipe across the photo to go to the
next or the previous one.

Chrome on Android can open folders. On the iPhone you
[choose photos](#without-folders) instead.

## Go back, or try something else

Every edit becomes a version once you rest for half a second. In **History**:

- choose a version to return to it. What came after it is kept.
- choose the fork icon to start a separate line of edits from it, and switch
  between the lines with the **Fork** list.

## Export

**Export** draws the photo with its edits as a JPEG, WebP or PNG, at full size
or at 4096, 2048 or 1080 pixels on its longest side. A JPEG keeps the camera,
the lens and the exposure. It leaves out where the photo was taken.

## Let an assistant help

An assistant such as Claude can look at the photos of the open folder, and tell
you what it would do with them. If you choose so, it can also edit them.

1. Install the program that connects the two, as
   [its README](https://github.com/shikanime-studio/websites/tree/main/packages/fade-mcp#install-it)
   describes.
2. Ask the assistant to look at your photos. It gives you a code.
3. In Fade, open **Settings** and enter the code under **Assistant**. Choose
   **Look only** or **Look and edit** there. Each new tab starts with
   **Look only**. Your browser asks once whether Fade may reach programs on your
   computer.

The assistant sees file names, camera details, your edits, and previews of the
photos it asks for. They go to the company that runs the assistant. Where a photo
was taken is left out. While it is connected, the bar at the top says so. It
ends when you press **Stop** or close the tab.

With **Look and edit** it can change sliders, overlays, splits, the crop and
spots, copy edits to other photos, and go back to a version. Each edit is a
version in **History** that begins with the assistant's name. **Undo Claude's
edits** takes back the last ones in one go, and they stay in the history. When it
wants to save files, Fade asks you each time, and you choose the folder.

## Good to know

- Your photo files are not changed. Edits are kept in this browser, on this
  computer: another browser does not see them, and clearing the site's data
  deletes them.
- Edits belong to a file by its name, size and date. After a rename, Fade shows
  the photo without its edits.
- Some RAW files are shown by the JPEG inside them: compressed ones, those of
  SuperCCD sensors, and those too large for the graphics card.
- Signing in is optional. It shows your name and picture, and nothing else.
- Fade measures how it is used with Mixpanel, including recordings of sessions.

Next: [how it is built](./architecture) and [how to work on it](./technical).
