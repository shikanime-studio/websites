---
sidebar_position: 10
sidebar_label: Fade
---

# Fade

Fade develops photos in the browser. It opens a folder on your computer, draws
JPEG and Fujifilm RAW files on your graphics card, and exports the result. The
photos stay on your computer, unless you sync a folder or let an assistant see
them.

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
on your next visit. They are not sent anywhere, unless you sync them.

- To take a copy away, press **Remove from this browser** under its details. The
  photo you chose it from stays where it is.
- They are copies: keep the originals. Clearing the site's data deletes them,
  and Safari may do so by itself after seven days in which you don't use Fade.
- On an iPhone and in Safari this needs version 26 or later.

## Edit

The work is divided into five **workspaces**, named at the top of the window. Each
shows only its own tools, on the right. The photo, how close you look at it and
the chosen step stay as they are when you go to another.

| Workspace   | What it is for                                                |
| ----------- | ------------------------------------------------------------- |
| **Library** | what a photo is, copying its edits to others, sync            |
| **Frame**   | cropping, correcting the lens, healing spots                  |
| **Color**   | light, wheels, curves, color, mixers, color tone, presets      |
| **Effects** | vignette, noise, presence, sharpening, pixel sort, grain      |
| **Export**  | the photo with its edits, as a file                           |

Around the photo are panels: **Versions**, **Steps**, [**Scopes**](#scopes),
**Photos** and the tools. Fade remembers how you arrange them.

- **Resize**: drag the edge between two panels, or beside the photo.
- **Hide**: drag the edge all the way. A short line stays there. Drag it back to
  show the panel again.
- **Move**: drag a panel by its title to the left, to the right or under the
  photo. Versions, Scopes and the tools are only at the sides.

With the keyboard, go to an edge with Tab. The arrows resize, and Enter hides or
shows.

### Scopes

Scopes measure the colors of the photo with its edits, so you need not trust your
eyes or your screen. Switch on as many as you like:

| Scope       | What it shows                                                  |
| ----------- | -------------------------------------------------------------- |
| Levels      | how often each level occurs, for red, green and blue           |
| Waveform    | the levels from left to right in the photo. White is where all three agree |
| Parade      | the same for red, green and blue side by side, to see a color cast |
| Vectorscope | the hues around the middle, further out the stronger. Gray is in the middle |

On the vectorscope, the line at the upper left is where skin of any tone lies,
and the squares are the pure colors. Most photos are near gray: **2.5×** looks
closer.

Point at the photo with the mouse to read a color in numbers and to see where it
is on every scope. H is its hue in degrees, S how far it is from gray, and L how
bright it is. On a phone, **Scopes** is a tool of the Color workspace.

### Search

Press **Ctrl K**, or **⌘ K** on a Mac, to find and do anything by its name:
tools, sliders, photos, versions, steps and panels. Enter takes the first result.

- `exposure` goes to the slider, ready for the arrow keys.
- `exposure 0.5` sets it.
- `add radial`, `hide versions` or `move photos to the left` do what they say.

### Steps

In Color and Effects, a graph under the photo shows the edit as steps, from left
to right. Choose a step, and the tools change that step only. **Global** is the
whole photo. Buttons beside the graph add a linear or radial gradient, a mask
that you paint by hand, or a [color range](#color-ranges).

- **Split** gives the chosen step a second branch beside it. Both start from the
  same picture. Where they meet, choose how they become one: **Add** all that
  they change, **Mix** them evenly, or keep the lightest or darkest of each color
  with **Lighten** and **Darken**.
- The arrows move a step earlier or later, also into a branch and out of it.
- The eye hides a step, or a whole split, without losing it.
- When one of two branches is empty, removing it joins the split again.

### Color ranges

A step can be for some colors only, such as the blue of a sky.

1. Press **Add color range** beside the graph, or turn on **Only a color range**
   in the settings of a step that has a mask.
2. Click the color in the photo, or drag over several. Until the step changes
   something, the photo shows what is in the range in color and the rest in gray.
   **Show mask** does so later.
3. Hold Shift, or choose **Add**, to make the range larger.

The strips show which hues, saturations and brightnesses are in the range, and
the sliders under them change each. **Range softness** lets it fade out instead
of ending at once. Press **Pick** again to drag the photo as before.

### Tools

| Tool                | What it does                                                    |
| ------------------- | --------------------------------------------------------------- |
| Crop                | sides, shape, straightening, quarter turns, mirroring           |
| Retouch             | heals spots, or copies another place over them                  |
| Step                | where the chosen step shows, and how strongly                   |
| Presets             | four built-in looks, and those you save                         |
| Copy to other photos | takes the edits of one photo to the photos you chose            |
| Lens                | distortion, dark corners and color fringes, from the RAW file's own data |
| Light               | exposure, contrast, highlights, shadows, whites, blacks         |
| Color wheels        | lift, gamma, gain and offset: a hue and a brightness for the blacks, what is between, the whites, and everything |
| RGB mixer           | what red, green and blue are made of, also to swap them         |
| Curve               | tone curve, for all channels or one                             |
| Color               | temperature, tint, vibrance, saturation, hue                    |
| Color mixer         | curves over the hues: another hue, saturation or brightness for eight of them |
| Saturation curves   | saturation by brightness and by saturation, brightness by saturation |
| Color tone          | tints for shadows, midtones and highlights, without a change in brightness |
| Vignette, Grain     | effects of a lens and of film                                   |
| Noise reduction, Presence, Sharpening | detail, clarity and dehaze                    |
| Pixel sort          | sorts runs of pixels by brightness                              |

Drag the dot of a **wheel** towards a hue: the photo goes the same way on the
[vectorscope](#scopes). The bar under it makes that part brighter or darker. Drag
the points of a **curve** up and down. While you point at the photo, a dashed line
shows where its color is on the curve, and so which point changes it. A double
click puts a wheel, a point or a slider back.

To copy edits, press `Ctrl`+`Shift`+`C` (`Cmd` on a Mac), choose photos in the
filmstrip by clicking them with `Ctrl` or `Shift` held, and press
`Ctrl`+`Shift`+`V`. The crop and the healed spots only go along when you ask
for them.

## On a phone

The workspaces are tabs at the foot of the screen. One opens under the photo, and
shows one tool at a time. A second tap on its tab leaves only the photo. Swipe
across the photo to go to the next or the previous one, or choose one in
**Library**.

In Color and Effects, **+** beside the graph adds, splits, moves and removes
steps. The versions are behind the clock at the top.

Chrome on Android can open folders. On the iPhone you
[choose photos](#without-folders) instead.

## Go back, or try something else

Every edit becomes a version once you rest for half a second. In
**Versions**:

- choose a version to see it. It is highlighted, and nothing is added.
- edit from an older version to start a fork there. The newer versions stay.
- choose the fork icon to start a separate line of edits from it, and switch
  between the lines with the **Fork** list.

## Export

**Export** draws the photo with its edits as a JPEG, WebP or PNG, at full size
or at 4096, 2048 or 1080 pixels on its longest side. A JPEG keeps the camera,
the lens and the exposure. It leaves out where the photo was taken.

With a [drive](#sync-with-your-drive), **Save to drive** puts it in a folder
**Exports**: beside the photos when their folder is in the drive, and in
`Fade/Exports` when it is not. It never replaces an earlier export.

## Sync with your drive

This is for people who have a drive in [Transfert](../transfert/index.md).

1. Sign in to Transfert in the same browser.
2. In Fade, open **Settings** and press **Connect drive**. This uploads nothing.
3. Open a folder, and turn on **Sync this folder** under **Drive** in the
   **Library** workspace.

Its photos then go to `Fade/<folder>` in the drive, with the edits of each in a
file beside it. Open the same folder on another computer and turn sync on there
too: edits go both ways, within about half a minute.

- When two devices edited the same photo, nothing is lost. One line of edits
  goes on, and the other becomes a fork in **Versions**.
- Sync never deletes anything, on either side. What you delete in one place
  stays in the other.
- A photo with the same name as another one in the drive is left alone, and
  Fade says so.
- It works while Fade is open. Photos added to the folder are sent the next time
  you open it.

### Open a folder of the drive

On a phone, or a computer without the folder, open it from the drive. Press
**Open from drive** on the first screen, or under **Drive** in the **Library**
workspace. Your edits are saved in the drive, beside the photos.

A photo is downloaded when Fade first shows it. The browser keeps up to 4 GB of
them for the next visit, where it can.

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
version in **Versions** that begins with the assistant's name. **Undo Claude's
edits** takes back the last ones in one go, and they stay in the history. When it
wants to save files, Fade asks you each time, and you choose the folder.

## Good to know

- Your photo files are not changed. Edits are kept in this browser, on this
  computer. Without sync another browser does not see them, and clearing the
  site's data deletes them.
- Edits belong to a file by its name, size and date. After a rename, Fade shows
  the photo without its edits.
- Some RAW files are shown by the JPEG inside them: compressed ones, those of
  SuperCCD sensors, and those too large for the graphics card.
- Signing in is optional. It shows your name and picture, and nothing else.
- Fade measures how it is used with Mixpanel, including recordings of sessions.

Next: [how it is built](./architecture) and [how to work on it](./technical).
