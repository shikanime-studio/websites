---
position: 51
group: Look things up
---

# Fade reference

Look up a tool, a scope, a shortcut or a limit.

## Tools

The **?** beside a tool opens its guide, with each of its settings. That is on
the page of the tool under [Modules](/modules), where you can also try it.

| Tool | Group | What it does |
| --- | --- | --- |
| [Crop](/modules/crop#guide) | Crop | sides, shape, straightening, quarter turns, mirroring, and [framing people](./edit-several-photos.md#crop-many-photos-at-once) |
| [Lens](/modules/lens#guide) | Crop | distortion, [walls that lean](./fix-a-photo.md#walls-lean-in), dark corners and color fringes, from the RAW file's own data |
| [Light](/modules/light#guide) | Color | exposure, contrast, highlights, shadows, whites, blacks |
| [Color](/modules/color#guide) | Color | temperature, tint, vibrance, saturation, hue. **Color tone** in it tints shadows, midtones and highlights, without a change in brightness |
| [Curve](/modules/curve#guide) | Color | tone curve through points that you add, for all channels, brightness or one, with a strength for each and soft limits for white and black |
| [Color mixer](/modules/mixer#guide) | Color | curves over the hues: another hue, saturation or brightness for eight of them. **Saturation curves** in it go by brightness and by saturation |
| [Color wheels](/modules/wheels#guide) | Color | lift, gamma, gain and offset: a hue and a brightness for the blacks, what's between, the whites, and everything. **RGB mixer** in it is what red, green and blue are made of, also to swap them |
| Presets | Color | [presets](./presets.md) for a step with a mask. Those for the whole photo are under it |
| [Skin and eyes](/modules/skin#guide) | People | [smooths skin](./retouch-people.md#smooth-skin) and keeps its texture, evens out its tone, takes off shine, softens lines, [matches the skin of a body to the face](./retouch-people.md#match-the-skin-of-a-body-to-the-face), [smooths hands and brightens nails](./retouch-people.md#smooth-hands-and-brighten-nails), [whitens eyes and teeth, and takes red out of eyes](./retouch-people.md#change-eyes-teeth-and-makeup) |
| [Makeup](/modules/makeup#guide) | People | [a color on lips, cheeks, eyelids or eyebrows](./retouch-people.md#change-eyes-teeth-and-makeup) |
| [Hair and clothes](/modules/recolor#guide) | People | [another color](./retouch-people.md#change-the-color-of-hair-and-clothes) for them, [softer creases and less moiré](./retouch-people.md#soften-creases), and [less shine and fewer loose strands](./retouch-people.md#fix-a-wig) for a wig |
| [Face and body](/modules/face#guide) | People | [the width of faces, and how large eyes, nose and mouth are](./retouch-people.md#change-the-shape-of-faces), and [the width of shoulders, waist, hips, arms and legs](./retouch-people.md#change-the-shape-of-bodies) |
| [Heal](./heal.md) | Repair | heals spots, finds [blemishes](./retouch-people.md#cover-blemishes-and-lint), copies another place over them, or removes [objects](./edit-photos.md#remove-an-object) and [people in the background](./retouch-people.md#remove-people-in-the-background) |
| [Shape](./shape.md) | Repair | [pushes, enlarges or shrinks](./edit-photos.md#change-a-shape-by-hand) what a stroke goes over |
| [Fill](/modules/aifill#guide) | Repair | puts something else where you paint, or [takes away what is there](./edit-photos.md#fill-a-part), with a model at OpenRouter |
| [Detail](/modules/presence#guide) | Effects | presence, sharpening and noise reduction: detail, clarity and dehaze |
| [Vignette and grain](/modules/vignette#guide) | Effects | effects of a lens and of film |
| [Backdrop](/modules/backdrop#guide) | Effects | [a color, a photo or a blur](./retouch-people.md#change-the-backdrop) behind people |
| [Relight](/modules/relight#guide) | Effects | [a lamp in the scene](./retouch-people.md#relight-the-scene), in front of people or behind them |
| [Pixel sort](/modules/pixelSort#guide) | Effects | sorts runs of pixels by brightness |

**Step** isn't tied to a group. It says where the chosen step shows and how
strongly. The crop, the lens, retouching and shaping cover the whole photo, so
their steps have no such settings.

**Info**, beside the photos or on a phone under **Details**, has what a photo
says, such as its title, date and location, [to change
there](./choose-photos.md#change-what-a-photo-says).

Over all photos is [what is shown of them](./choose-photos.md), and **Add
photos**. Their filter finds [blur, closed eyes, copies and similar
photos](./sort-a-shoot.md), and suggests which to edit first. Once you choose
some, a bar has stars, marks and the rest. Behind its three dots, **Copy
edits**, **Paste edits** and **Match colors** make them [look like one of
them](./edit-several-photos.md#copy-edits-from-one-photo).

## Scopes

| Scope       | What it shows                                                  |
| ----------- | -------------------------------------------------------------- |
| Levels      | how often each level occurs, for red, green and blue           |
| Waveform    | the levels from left to right in the photo. White is where all three agree |
| Parade      | the same for red, green and blue side by side, to see a color cast |
| Vectorscope | the hues around the middle, further out the stronger. Gray is in the middle |

On the vectorscope, the line at the upper left is where skin of any tone lies,
and the squares are the pure colors. Most photos are near gray, so **2.5×**
looks closer.

## Keyboard shortcuts

| Key                        | What it does                        |
| -------------------------- | ----------------------------------- |
| `→` / `←`                  | next, previous photo                |
| `Home` / `End`             | first, last photo                   |
| `+` / `-`                  | zoom in, zoom out                   |
| `z`                        | whole photo or 100%                 |
| `v`                        | select, or use the tool in hand     |
| `h`                        | the hand, which only moves the photo |
| `t`                        | drag on the photo to grade          |
| `Space`, held              | the hand, until you let go          |
| `o`                        | show what the chosen step covers    |
| `Shift`+`O`                | hide or show all that is drawn over the photo |
| `F2`                       | rename the chosen step or version   |
| `1` to `5`, `0`            | give stars, take them away          |
| `p` / `x` / `u`            | pick, reject, take the mark away    |
| `Ctrl`+`K`                 | search                              |
| `Alt`+`L`                  | the layout before; hold `Alt` to go on |
| `Ctrl`+`A`                 | choose all photos                   |
| `Ctrl`+`Z`                 | undo                                |
| `Ctrl`+`Shift`+`Z`         | redo                                |
| `Ctrl`+`Shift`+`C`         | copy the edits of the photo         |
| `Ctrl`+`Shift`+`V`         | paste them on the chosen photos     |
| `Escape`                   | go back to one photo                |

On a Mac, press `⌘` where it says `Ctrl`. You can
[change every shortcut](./customize.md#change-the-keyboard-shortcuts)
but `Escape`, or have
[those of another app](./customize.md#use-the-keys-of-another-app).

## Double click and right click

| Where                        | Double click         | Right click                                  |
| ---------------------------- | -------------------- | -------------------------------------------- |
| Photo that is open           | see it alone         |                                              |
| Photo in a list              |                      | pick, reject, give stars, copy and paste edits |
| Name of a project            | rename it            | open, rename, delete                         |
| Step                         | rename it            | rename, move, split, remove                  |
| Name of a version            | rename it            | show, rename, pin, write a note, fork        |
| Note on a version            | change it            |                                              |
| Name of your preset          | rename it            | use, make a favorite, rename, delete         |
| Name of your layout          | rename it            | use, rename, delete                          |
| Number of a slider           | type a value         |                                              |
| Name of a slider             | set it back          |                                              |

`Enter` keeps what you typed, and `Escape` doesn't. On a phone, hold a finger on
a project, a version, a preset or a layout to open its menu.

## Files and limits

| What               | Value                                                             |
| ------------------ | ----------------------------------------------------------------- |
| Photos to edit     | JPEG, Sony RAW (`.ARW`), Fujifilm RAW (`.RAF`)                    |
| Sony RAW shown by the JPEG inside | sizes M and S, "Compressed HQ", and cameras from before 2010 |
| Fujifilm RAW shown by the JPEG inside | cameras with a SuperCCD sensor |
| Any RAW shown by the JPEG inside | damaged files, and files too large for the graphics card |
| Files to look at   | videos, sounds, PDF files, texts                                  |
| Export             | JPEG, JPEG XL, AVIF, TIFF, PNG, WebP, at full size or smaller; a TIFF also with layers |
| Largest AVIF       | about 40 million pixels; from about 30 its colors are less sharp  |
| People in a photo  | up to 8                                                           |
| Photos of a drive kept in the browser | about 4 GB                                     |
| Languages          | English, French, Japanese                                         |
