---
sidebar_position: 10
sidebar_label: Fade
---

# Fade

Fade develops photos in the browser. It gathers your photos in projects, draws
JPEG and Fujifilm RAW files on your graphics card, and exports the result. The
photos stay on your computer, unless you sync a project or let an assistant see
them.

Open it at [fade.shikanime.studio](https://fade.shikanime.studio).

## What you need

- A browser with WebGPU. Chrome and Edge can also open a folder. In the others
  you choose photos one by one, or several at once.
- Without WebGPU a photo can still be looked at, but not edited.
- What your browser can't do stays in its place, greyed out, with the reason next
  to it.

### Check your browser

When edits, single photos or projects can't work in your browser, Fade says so on
the page of your projects. **See what works** there, next to a photo without its
edits and in **Settings** opens **Compatibility**:

- **This browser** tries each thing that Fade needs, on your own device, and
  says what to do about those that don't work.
- **Other browsers** is a table of what the others can do, and from which
  version.
- **Copy report** copies the list with the version of your browser, for when you
  ask for help. It has nothing about your photos.

A warning that you close stays closed, until something else stops working.

## Projects

Fade opens on your **projects**. A project keeps the photos of a shoot together,
with their edits. It points to your files, and never moves or changes them.

1. Press **New project**, and give it a name. Without one it is called after the
   folder.
2. Add photos: **Choose a folder**, **Choose photos**, or **Choose from drive**
   when you connected a [drive](#sync-with-your-drive). You can add several.
3. Press **Create project**.

Each project has **edits of its own**. The same photo can be in two of them and
look another way in each. What you change in one does not change the other. A
photo starts with the edits that it had where you took it from.

The name of the open project is on the line under the header. Press **Projects**
before it to go to the others. The settings have the same line, which leads back
to your photos. A project opens on the photo you left it on.

| Key       | What it does            |
| --------- | ----------------------- |
| `→` / `←` | next, previous photo    |
| `Home`    | first photo             |
| `End`     | last photo              |
| `+` / `-` | zoom in, zoom out       |
| `z`       | whole photo or 100%     |

Double-click a photo to see it alone on the screen.

Files with the same name and another extension, such as `DSC1.RAF` and
`DSC1.JPG`, are grouped: the filmstrip shows one of them, and the panel lists
the others under **Grouped Files**. When two folders have a photo of the same
name, the second is called `DSC1 (2).JPG` in the project.

After a refresh, the project that was open comes back with the same photo. When
your browser wants to ask first, press **Reopen**.

### Change a project

Everything is under **Project** in the **Library** workspace.

- **Add photos** in the same ways as at the start. Choosing a folder again adds
  what is new in it.
- **Take photos out** with **Remove from project**, under the details of a
  photo. This deletes the edits they have in it. The files stay where they are.
- **Make another project** of some photos: choose them in the filmstrip with
  `Ctrl` or `Shift` held, and press **New project of 5 photos**. It starts with
  a copy of their edits.
- **Find a folder** that was moved or renamed: press **Find the folder**. The
  edits were never lost, and show again.

To rename or delete a project, press the dots on its card. Deleting it deletes
its edits, and never the photos.

If you used Fade before it had projects, your folder still opens with its
edits. Press **Make a project** under **Project** to go on in one. It takes a
copy of the edits.

### Without folders

Safari and Firefox can't open a folder, and neither can any browser on the
iPhone. There you use **Choose photos**. Fade copies them into the storage your
browser has for it, so they are still there on your next visit. They are not
sent anywhere, unless you sync them. In Chrome and Edge, **Choose photos** does
the same.

- They are copies: keep the originals. Clearing the site's data deletes them,
  and Safari may do so by itself after seven days in which you don't use Fade.
- A copy is deleted when no project has it any more. The photo you chose it from
  stays where it is.
- On an iPhone and in Safari this needs version 26 or later.

## Edit

There are two places, named at the top of the window:

- **Library** has all photos of the folder. It says what the chosen photo is,
  copies its edits to others, and syncs. Double-click a photo to edit it.
- **Edit** has one photo, its steps, and every tool on the right.

The tools of Edit are in three groups. Fold away those you don't use, and Fade
remembers it.

| Group       | What is in it                                                 |
| ----------- | ------------------------------------------------------------- |
| **Frame**   | cropping, correcting the lens, healing spots                  |
| **Color**   | light, wheels, curves, color, mixers, color tone, presets      |
| **Effects** | vignette, noise, presence, sharpening, pixel sort, grain      |

**Export**, at the top of both, saves the photo with its edits as a file.

Around the photo in Edit are panels: **Versions**, **Steps**, [**Scopes**](#scopes),
**Photos** and the tools. Fade remembers how you arrange them, in the Library and
in Edit each by itself.

- **Move**: drag a panel by its title. A dashed box shows where it goes: next to
  the photo or another panel, along a whole side, or into the space of another
  one, as a tab.
- **Resize**: drag the edge between two panels, or beside the photo.
- **Fold**: press the **−** in its title, press the title twice, or drag its edge
  all the way. Its title stays, or its icon when a whole side is folded. Press
  that to unfold it.
- **Pull out**: drag Frame, Color or Effects out of the tools by its name, or
  press the button beside it, and it is a panel of its own. **···** in its title
  has **Put back**.
- **Start over**: search for `put the panels back`.

Without a mouse, **···** in the title of a panel has all the moves, and so has
the search. Go to an edge with Tab: the arrows resize, and Enter folds or
unfolds.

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
- `exposure 0.5` sets it. In French, `exposition 0,5` does too.
- `add radial`, `hide versions` or `move photos to the left` do what they say.

### Steps

A graph under the photo shows the edit as steps, from left
to right. Choose a step, and the tools change that step only. **Global** is the
whole photo. Buttons beside the graph add a linear or radial gradient, a mask
that you paint by hand, the [people](#people) in the photo, or a
[color range](#color-ranges).

- **Split** gives the chosen step a second branch beside it. Both start from the
  same picture. Where they meet, choose how they become one: **Add** all that
  they change, **Mix** them evenly, or keep the lightest or darkest of each color
  with **Lighten** and **Darken**.
- The arrows move a step earlier or later, also into a branch and out of it.
- The eye hides a step, or a whole split, without losing it.
- When one of two branches is empty, removing it joins the split again.

### People

A step can be for people only, or for part of them: brighter faces, calmer
clothes, a darker backdrop.

1. Press **Add people** beside the graph. Fade looks for them, which takes a few
   seconds. The first time it also downloads about 32 MB.
2. Choose **Who**: everyone, or one person, counted from the left.
3. Choose **What of them**: face, body skin, hair, clothes, belongings, or the
   backdrop. **Of the face, more finely** has eyes, eyebrows, eyelids, the skin
   under the eyes, cheeks, lips, and teeth. A red veil shows it until the step
   changes something.

Any tool then changes that and nothing else. The photo does not leave your
device for this. It finds up to eight people. It can be wrong, above all with
wigs, face paint, masks and people who hold each other: check the edges up close.

The same step on another photo looks for the people there, so you can
[edit several photos at once](#several-photos-at-once) with it.

### Skin

Press **Retouch people** beside the graph, then **Add skin retouch**. It adds a
step for the face and body skin of everyone in the photo, which smooths a little
and evens out the tone from the start. Choose one [person](#people) in it to
treat each differently. Under **Skin** in **Effects** are its sliders:

- **Smoothing** takes away blotches. Pores, freckles and lines stay.
- **Softer lines** lightens wrinkles, and keeps the skin's texture over them.
- **Blotch size** is how large those are. Raise it for a face that fills the
  photo, and lower it for one that is far away.
- **Even tone** brings redness and patches closer to the color around them.
- **Less shine** takes the glare off a forehead or a nose.

To cover blemishes, press **Heal spots** in **Frame**, then **Find blemishes**.
Each one found becomes a spot that you can move or remove, and all of them can be
undone in one step. **How much to find** goes from only what stands out to faint
marks too. Fade can't tell a freckle, a mole or drawn makeup from a blemish, so
check what it covered.

### Eyes, teeth and makeup

**Retouch people** beside the graph also has a step for each part of a face. Like
that for skin, it is for everyone until you choose one [person](#people), and it
does something from the start:

| Press                | What it does                                                |
| -------------------- | ----------------------------------------------------------- |
| Brighten eyes        | whiter whites, and clearer eyes                             |
| Whiten teeth         | less yellow, and brighter. Lips and gums keep their color   |
| Soften under the eyes | lighter lines, and the color of the skin around             |
| Add lip color        | a color on the lips, with their light and shade             |
| Add blush            | the same on the cheeks, softly                              |
| Add eye shadow       | the same on the eyelids                                     |

**Whiten**, **Skin** and **Makeup** in **Effects** have the sliders. For makeup,
the wheel chooses the color, **Depth** makes it darker, and **Makeup** is how much
of it there is. All three work on any mask, also one that you paint.

It needs a face that shows both eyes, more or less. Hair over a face is left
alone. In a face that is far away, eyes are only a few pixels: look up close.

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
| Retouch             | heals spots, finds [blemishes](#skin), or copies another place over them |
| Step                | where the chosen step shows, and how strongly                   |
| Presets             | four built-in looks, and those you save                         |
| Copy to other photos | takes the edits of one photo to the photos you chose            |
| Lens                | distortion, dark corners and color fringes, from the RAW file's own data |
| Light               | exposure, contrast, highlights, shadows, whites, blacks         |
| Skin                | [smooths skin](#skin) and keeps its texture, evens out its tone, takes off shine, softens lines |
| Whiten              | [whiter eyes and teeth](#eyes-teeth-and-makeup)                 |
| Makeup              | [a color on lips, cheeks or eyelids](#eyes-teeth-and-makeup)    |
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

### Several photos at once

Choose photos in **Library** or in the row of photos:

- by touch: press **Choose several**, or hold a finger on a photo, and tap the
  others. Hold a finger on another one to take all between them.
- with a mouse: click with `Ctrl` (`Cmd` on a Mac) held for one more or less,
  or with `Shift` held for all between. `Ctrl`+`A` chooses all.

A bar says how many are chosen. While **Edit together** is on, what you change
on the photo on screen goes to all of them: sliders, presets and steps with
their masks. A slider sets the same value on each. The crop, healed spots and
versions stay with their own photo. The arrow keys go from one chosen photo to
the next.

The arrow in the bar undoes the last change on all of them at once. A photo that
you edited since is left as it is. **Done** or `Escape` goes back to one photo.
Each photo has the change as a version of its own, so you can also go back on
one of them later.

To copy all edits of a photo, press `Ctrl`+`Shift`+`C`, choose photos, and press
`Ctrl`+`Shift`+`V`. The crop and the healed spots only go along when you ask
for them.

## On a phone

Library, Frame, Color, Effects and Export are tabs at the foot of the screen.
One opens under the photo, and shows one tool at a time. A second tap on its tab
leaves only the photo. Swipe across the photo to go to the next or the previous
one, or choose one in **Library**.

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

With several photos open, choose which to export: this one, those you chose
together, or all of them. You pick a folder once, and no file in it is replaced.
A browser that can't open folders downloads them one by one. A photo that fails
is counted, and the others go on.

With a [drive](#sync-with-your-drive), **Save to drive** puts it in a folder
**Exports**: beside the photos when their folder is in the drive, and in
`Fade/Exports` when it is not. It never replaces an earlier export.

When the drive does not answer, the export is kept in this browser, and Fade
sends it once the drive is back and Fade is open. Until then, don't clear the
site's data. A folder that Fade never saw needs the drive the first time.

## Switch tools off

In **Settings**, under **Plugins**, are the effects and color tools that Fade is
made of, the crop and the lens too. Switch off what you don't use, and it leaves
the panels, the phone's tabs and the search. An assistant can't use it either.
What finds [people](#people) is there too, and downloads nothing while it is off.

A photo is shown and exported without what is off, also when it was edited with
it. Fade then says so above the tools and in the export, with a button that
switches it on. Nothing is lost: the edits keep the settings, and the photo is
as it was once the tool is on again.

Under **Previews** are what plays videos and sounds, and shows PDF files and
texts. A file whose preview is off is still in the project, and says so when you
open it.

The choice is for this browser and all projects in it.

## Sync with your drive

This is for people who have a drive in [Transfert](../transfert/index.md).

1. Sign in to Transfert in the same browser.
2. In Fade, open **Settings** and press **Connect drive**. This uploads nothing.
3. Open a project, and turn on **Sync this project** under **Drive** in the
   **Library**.

Its photos then go to `Fade/<project>` in the drive, with the edits of each in a
file beside it. On another computer, make a project of the same name with the
same photos and turn sync on there too: edits go both ways, within about half a
minute.

- When two devices edited the same photo, nothing is lost. One line of edits
  goes on, and the other becomes a fork in **Versions**.
- Sync never deletes anything, on either side. What you delete in one place
  stays in the other.
- A photo with the same name as another one in the drive is left alone, and
  Fade says so.
- It works while Fade is open. Each project is synced on its own.

### Open a folder of the drive

On a phone, or a computer without the folder, start a project from the drive with
**Choose from drive**. Its edits are saved in the drive, beside the photos,
unless another project here already does that.

A photo is downloaded when Fade first shows it. The browser keeps about 4 GB of
them for the next visit, where it can. Without a network, the folder opens as
you last saw it, with the photos that were shown before.

## Let an assistant help

An assistant such as Claude can look at the photos of the open project, and tell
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

## Language and theme

Fade is in English, French and Japanese. It starts in the language your browser
asks for. Change it in
**Settings**, the key with the two sliders in the header, where the theme is
too: the other apps follow. The steps and versions
of your photos change with it. The names that you or an assistant gave stay as
they are.

## Good to know

- Your photo files are not changed. Edits are kept in this browser, on this
  computer. Without sync another browser does not see them, and clearing the
  site's data deletes them.
- A project finds a photo by its name in the folder. After you rename the file,
  Fade says that it was not found, and keeps the edits.
- Some RAW files are shown by the JPEG inside them: compressed ones, those of
  SuperCCD sensors, and those too large for the graphics card.
- Signing in is optional. It shows your name and picture, and nothing else.
- Fade measures how it is used with Mixpanel, including recordings of sessions.

Next: [how it is built](./architecture) and [how to work on it](./technical).
