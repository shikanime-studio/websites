---
position: 5
label: Architecture
---

# Fade architecture

Everything that touches a photo happens in the browser. The page keeps React and
the edits. One web worker reads files and owns the graphics card. Another finds
the people in a photo, once a mask asks for them. What else takes long is done
by [small services](#small-services), each in a worker of its own.

```mermaid
flowchart LR
  subgraph page["Page"]
    UI[React components]
    ATOMS[Effect atoms]
    EDITS[Edit model]
  end
  subgraph worker["Web worker: packages/images"]
    RPC[Effect RPC]
    CODEC[Codec: JPEG, TIFF, RAF, ARW]
    ENGINE[Render engine: TypeGPU]
  end
  subgraph finder["Web worker: packages/people"]
    FIND[Finds people]
  end
  PLACE[(Folder, copies in the browser, or drive)]
  IDB[(IndexedDB)]
  UI -->|action| ATOMS --> EDITS
  EDITS -->|versions| IDB
  PLACE -->|file, through packages/vfs| ATOMS
  ATOMS -->|overlays| RPC
  RPC --> CODEC --> ENGINE
  ENGINE -->|frame, moved| UI
  ATOMS -->|small photo| FIND
  FIND -->|maps| ATOMS
```

## Small services

The page only draws itself. What reads many pixels, or compares many photos, is
asked of a service in a web worker, so that sliders and scrolling go on.

| Service        | Its one job                                              | Worker                  |
| -------------- | -------------------------------------------------------- | ----------------------- |
| `PhotoEngine`  | draws and exports photos, keeps their notes | `images.worker.ts`      |
| `PhotoReader`  | makes thumbnails, reads the camera's data | `photo-reader.worker.ts` |
| `PictureEncoder` | writes AVIF and JPEG XL, for `PhotoEngine` | `picture-encoder.worker.ts` |
| `PeopleFinder` | finds people and their bodies                            | `people.worker.ts`      |
| `ObjectFiller` | finds what covers a removed object                       | `filler.worker.ts`      |
| `ShootJudge`   | looks at the photos of a shoot, and sorts them           | `shoot-judge.worker.ts` |
| `SpotFinder`   | finds blemishes, lint and people in the background       | `spot-finder.worker.ts` |

- Each has a contract of its own (`RpcGroup`), and shares nothing with the
  others: what it needs is in the question. So it can be tested, changed and
  replaced alone.
- All but `PhotoEngine` use `WorkerService` of `packages/std`. They start with
  the first question, and go after a minute without one, with their memory.
- Only `PhotoEngine` has the graphics card, so nothing else that takes long is
  done there: a photo has to be drawn again within a frame.
- A picture is moved to the worker and not copied. A file goes by reference, and
  is read there.
- When a worker breaks, its question fails with `ServiceLost`, the page says so,
  and the next question gets a new worker.

In a service of Fade, `<name>-rpcs.ts` is the contract, `<name>-server.ts` what
the worker does, and `<name>.ts` what the page asks.

## Edits are data

A photo has a graph of **overlays**. The first covers the whole image, and is where
edits start from. Others cover it too, or have a mask, a range of colors, or
both. An overlay names the modules it uses and their settings, and holds no
pixels.

A step holds as many edits as someone likes, as a layer does.
`transactions.ts` decides which one a slider changes:

- It is the chosen overlay, whatever the tool. Only people and assistants add
  one, never a tool that is used.
- The preset and the parts below take no edits, since the next preset takes the
  place of this one. While one of them is chosen, the tools show and change the
  last overlay for the whole photo that does (`editedLayerAtom`), and the first
  edit chooses it.
- `areas.ts` changes where an overlay works (`placeLayer`), and keeps its
  modules, opacity, place and a name that someone typed. Other code counts on a
  first overlay for the whole photo, so what that does goes into a new one.
- Who names no step, such as "Ask for an edit", changes the last one for the
  whole photo that has the setting, or else the last one that takes edits.

The crop, the lens, healed spots and bends exist once in a photo.
`photo-parts.ts` keeps each in an overlay with nothing else. Edits of an earlier
Fade hold them in the first overlay, and they leave it when they change. Where
an overlay has such a part, the edits have a newer format, which an older Fade
leaves alone.

Overlays follow each other, and a **split** holds branches that start from the
same picture and are blended again. A branch can split too. There are no loose
links to go wrong, since a split holds its branches. On
screen they are a graph, drawn by `StudioGraph` of the
[design system](../../design/components/graph.md).

```mermaid
flowchart LR
  P[Photo] --> G[Global] --> E[Whole photo 1]
  subgraph S["Split 1"]
    L[Linear 1]
    R[Radial 1]
  end
  E --> L --> B((blend))
  E --> R --> B
  B --> C[Brush 1] --> K[Crop]
```

Each node shows the photo with all that leads to it. `step-preview-atoms.ts`
draws the part of the graph up to there (`graphUpTo`), 160 pixels long, once the
edits rest for a moment. It draws one at a time, so that the photo on screen
goes first, and a node is drawn again only when something before it changed. The
versions have such pictures too, each drawn once it is scrolled to.

`StudioGraph` decides which part of the graph is in sight. `StepGraph.tsx` tells
it what a step says and does. After the last step is a place for the next one,
`AddStep`, which puts it there. An empty branch is such a place too. The search
adds a step after the chosen one instead.

The first node is the photo itself. `shownUpToAtom` shows the photo without its
edits, or with those up to one step: `shownOverlaysAtom` has only these then,
while the graph and the chosen step stay as they are. Any edit, another photo, or
choosing a step ends it. `lookAtom` does the same for as long as a mouse rests on
the picture of a step or a version.

The crop is an edit like any other. Its frame is on the photo while the crop is
what is worked on, and any other action takes it away (`keepsCrop`). Touching
any of its tools brings it back (`holdCropAtom`), so no button starts it.

What the tools of the crop say is read from the crop itself
(`src/lib/crop/framing-atoms.ts`): its shape, and how close it is to the people
in the photo. Who is in it is only known once someone asked for a framing, so a
crop from before the page was opened is "Custom" until then.

A **version** is a whole graph, with the version it came from. A **fork** is a
named line of versions. Versions are never rewritten:

- choosing a version shows it, and adds nothing
- an edit made from an older version starts a fork, so the newer ones stay
- forking starts a new line from it

So nothing that was saved can be lost by going back.

What is edited now is the **draft**. It is saved each time it rests
(`VITE_EDITS_REST`), and becomes a version when a command is for another tool or
step (`subjects.ts`), when nothing changed for some minutes
(`VITE_VERSION_REST`), and before anything that needs a version: another one that
is shown, a mark, a paste, an export, an ask, or leaving the photo. The list shows
the draft as the version that it will be, under the id that it gets
(`draftIdAtom`). A draft of an older version has its fork as soon as it rests.

The draft is also in the TIFF beside a photo and in the one in Boites, so that
nothing is lost with a device. Others leave it alone until it is a version, as
each would make one of its own of it.

Two **windows** with the same photo can only put versions together. So a window
says when it opens a photo (`greet`), and from then on each rest is a version in
both (`meetOther` in `edit-session.ts`). A draft that the other one made a version
of is not made into a second one.

**Undo** goes along a trail of where the edits rested (`trail.ts`). It changes the
draft and what is shown, and never a version. It starts with the versions that
led to the draft, so it also works after a reload. What is undone and then edited
over is gone unless it was a version.

Pins and notes are **marks** beside the versions, each with the id of its
version and the time it was made. The latest mark of a version counts, on every
device. Unpinning and emptying a note leave a mark too, so that a device which
has not heard of it does not bring the old one back.

An export that arrived, on this device or in the drive, leaves a mark as well,
on the version that was drawn. The mark is out of date once the line of that
version went on after the export and looks another way. That is worked out when
it is shown, and not saved.

A photo can be open in several windows. Saving **adds to** what is kept
(`withKept`, the same merge as between devices), and the windows take turns at
it. Each tells the others which photo it saved, and a window with that photo
open goes on from there. When both changed it in the same moment, one of the two
becomes a fork.

Every change is a **command**: plain data that a schema checks, which names the
overlay it is for. `run` answers with the new edits, or says why it refused.
`runAll` runs several as one version, or none of them. A version can say that an
assistant made it. The interface has no other way to change edits.

With several photos chosen, the commands for the photo on screen are noted, and
run on the others once they rest for half a second. New steps get their id
before that, so each photo knows them by the same one. One that the photo on
screen had from before is added to the others first. A command that a photo
refuses, such as one for a step that it lacks, is passed over. What each photo
went from and to is kept until the page closes, and undoing shows the version
from before. Each rest is a version in those photos, so that one step undoes it
in all of them.

```mermaid
flowchart LR
  A[Original] --> B[Exposure 0.20] --> C[Contrast 0.10]
  B --> E["Fork 1: Saturation -1.00"]
```

## Projects point to photos

A project is a list of photos and the sources they come from. It holds no files.
A source is a kind of place, such as `folder`, `drive` or `box`, with data
that finds it again. Fade reads a project through one `Vfs` that puts its
sources together, so the filmstrip, the assistant and sync do not know about
them.

```mermaid
flowchart LR
  F[Folder] --> V[One Vfs]
  D[Drive] --> V
  T[Box of the project in Boites] --> V
  B[Copies in the browser] --> V
  V --> E[Editor]
  S[(Edits, by project and photo)] --> E
```

- A photo has an id in its project, and its edits are kept under the two
  together. So projects can't change each other's edits.
- Names in a project are unique. A photo keeps the name it got, also when others
  come or go, because sync names its files after it.
- Adding a photo first copies its edits, then saves the project. A project never
  refers to edits that are not there.
- A source that can't be read hides its own photos only.
- What an older Fade does not know in a project stays in it. A project with a
  newer `format` is left alone.
- Edits from before projects are still there under the file's name, size and
  date. They are what **Make a project** copies.

## Folders of other devices

A folder on a computer opens on a phone of the same person, while Fade is open on
both. No photo goes through a server.

```mermaid
sequenceDiagram
  participant P as Phone
  participant R as Room of the person
  participant C as Computer
  C->>R: opens a socket, and waits
  P->>R: which devices are open?
  P->>R: ring, with an offer
  R->>C: passes it on
  C->>P: answer, through the room
  P->>C: list, stat and read, directly
```

- **The room** is a Durable Object, one for each person, by their id
  (`src/lib/devices/device-room.ts`). It keeps nothing. The platform holds the
  sockets and answers their heartbeat, so the object sleeps while nobody asks.
  Awake all day, it would use most of the free plan of all apps. A day in the
  room is about a hundred of the 100,000 free requests, at most.
- **The connection** is a WebRTC data channel, encrypted between the two
  browsers. All they say is Effect RPC with three calls, `list`, `stat` and
  `read`. It is `packages/vfs/src/device`, which gives the other device as a `Vfs`.
- **There is no relay.** Where two networks keep the devices apart, Fade says so.
  A relay would have a price, as every photo would go through it.
- **What is shared** is the folders of the projects, those that the browser lets
  Fade read without a question. Whoever is signed in has it, without a switch.
  Only a browser with such a folder waits in the room, and only one of its tabs.
- **When it does not work** the list of devices says so, after a few tries.
  Being offline is no reason for it. Fade tries again by itself, less often the
  longer it takes, up to five minutes apart.
- **For the rest of Fade** a device is a drive that can't be written to, so its
  photos are kept in memory and in the browser as those of a drive.

## Workspaces are lists of tools

A tool is a component that stands on its own: it reads and changes the edits
through atoms, and does not know where it is shown. Each is a plugin that adds
itself to a list, and says in which workspaces it is and in which order. A wide
window shows all tools of a workspace beside the photo, and a phone has them in
one list under it.

There is one place, Photos. Its middle has all photos or the one that is open
(`middle-address.ts`), and the tools around them stay. There are five groups:
Crop, Color, People, Repair and Effects. They are the tabs of one panel in a
wide window, and with Export a row of buttons under the photo on a phone. Which
is which is in `workspaces.ts`.

Both are in the address, so a refresh and the back button keep to them.
`?photos=all` shows all photos, and `?workspace=effects` one, with that group
open. A wide window and a phone read the same addresses.

### One tool for what changes the same thing

Several modules can change the same thing, such as `skin` and `whiten`. For who
edits they are one tool, and `joined-tools.ts` says which. A module stays what
it was: it has its own settings in a step, its own switch and its own page, and
a tool is there as long as one of its modules is on. `toolOfModule` leads from a
module to the tool, for the search and the "?".

- An automatic way to do something is a setting of the tool that does it by
  hand. So the crop around people is **Framing** beside the shape, which reads
  what the crop is now, and not a tool or a button of its own.
- Opening a group takes in hand what it works with (`group-frame-tool.ts`): the
  frame in Crop, the brush in Repair. Nothing has to be started, and nothing is
  confirmed.
- A dot beside the name of a tool says that the chosen step changes something
  with it.

### Groups of tools

In a wide window people group the tools of all but Crop themselves, and
`tool-groups.ts` has the rules. A group has an id, a name if it was given one,
and the ids of its tools in order. The settings keep only that.

- Whatever was stored, every tool is in one group, once. One that is new, such
  as that of a plugin just added, is where it says it starts.
- The five groups are always there, and a group that people made is gone with
  its last tool. Crop takes no other tools and gives none away, as it is about
  the whole photo.
- A group that people made is a panel like any other (`group-atoms.ts`), which
  starts within the tools. So a tool on its own is a group of one, without a
  name, in a panel of its own, and the grid knows nothing of tools.
- What is dragged by a pointer shares `usePointerDrag`. A finger on a tool
  scrolls, so there the window behind the plus does the same.

## All photos come first

A press opens a photo in place, a tick chooses it. What comes up for the photos
lies over the grid and takes no room from it, so no photo moves from under a
finger.

They are in the same panel as the open photo, which has the others in a row
under it. Nothing around that panel moves when a photo opens, closes or changes:
a panel that has no use for the photo (`isFor`) says so, and keeps its place.
Only what people ask for comes and goes (`isNeeded`). Each tool for all photos
is a panel too (`library-panels.ts`), and so is Export. They `startsIn:
"asked"`, which is folded in any window until someone opens one. An open panel
takes its room from the photos, and the first one in sight stays there. The
filter is `within` the photos, as a menu, until it is made a panel. It has the
order of the photos and the check for blur and closed eyes too, as all of them
decide which photos one sees. A phone has no panels: there the tools are the
details, in the address as `details=open`, so back closes them.

There, as nowhere else, one ticked photo is already a choice: `tickedFilesAtom`
is what the bar is about. The first that was ticked is the one on screen, which
copying edits and matching colors start from.

The other ways to look at the photos are in the same tab (`components/judging`),
and the address says which, as `way=duel`. What an answer does to the marks and
who comes next is plain data in `lib/judging/rounds.ts`, and an atom writes it.
Stars and marks are the same buttons everywhere (`RateButtons`) with the same
keys (`useRateHotkeys`). Side by side the round says which photo has the keys,
so `data-judging` keeps those for the photo on screen away. They show the photo
as the camera made it, like the grid, and load the next ones ahead.

## What is open is in the address

`/` is always the projects. An open one is at `/project/<id>`, with the
workspace, what the middle shows, the photo on screen and the filter behind it.
So a refresh, the back button and a second tab each keep to their own.

```mermaid
flowchart LR
  A[Address] -- "refresh, back, a typed address" --> S[Screen]
  S -- "another photo or filter" --> A
```

- Opening a project, a place or a photo among all is a step to go back. Another
  photo or filter replaces the address, as nobody wants to go back through each
  photo.
- `src/lib/following.ts` decides which of the two changed last. It is pure, and
  tested with changes on both sides in any order.
- A photo is its id, and a name that is looked for stays out. A refresh sends
  the address to the server, which has no business knowing names of files.
- The order of the photos is a setting, the same in every project.
- `/project` without an id is a folder that was open before Fade had projects.
- A project that is not in this browser says so, and leads to the projects.

## Places are an open list too

Photos is a plugin, and others can be added beside it. A place has a name, an
icon and what its preview shows, which is the photos unless it says something
else. It gets a link in the header, an entry in the search, panels where people
put them and saved layouts of its own. A panel says in which places it is, by
their ids.

- The id of a place is also its address, as in `?workspace=map`. One that is not
  there now opens Photos.
- Links to the places are on every page, so what draws a place is only loaded
  with the editor: `places.ts` has only the names.
- The id of Photos is `edit`, from when it was one of three, so that the panels
  stay where people put them.
- Fade's own can't be switched off. Phones show only that one, as the others are
  made of panels.

## Panels are an open list, in a grid

The parts of the window are plugins as well, and the preview is one of them.
Each says in one place what it is called, at which side it starts, how large it
is, and what it shows. The title, the edges and all that people do with them are
[the tiles of the design system](../../design/components/tiles.md), which never
ask for a panel by its name to lay it out. The ones that Fade has are in
`own-panels.tsx`, and `PanelArea.tsx` hands them to the tiles.

Each place has one grid. A grid of an earlier Fade says `photo` where the
preview is, which `stored-grid.ts` reads. The five groups say that they are
`within` the tools, so that they can be pulled out of them. The tools give them
as their own `tabs`, so that there is one row of tabs and none under it. The
four scopes say that they `was` one panel, `scopes`.

All layouts start from one plan, so that nothing changes sides between them:
what is worked on is at the left, what changes it at the right, and the photo in
the middle, over its steps. Each side is as wide in all (`SideWidth`), which
keeps the photo where it is. The layouts in `ready-layouts.ts` only say what of
that plan is open. A new one keeps to it.

A held key steps through them, like windows with Alt and Tab. `layout-switch.ts`
has the order, the last used first, and `useLayoutSwitch` takes one once the key
is let go. Panels that were moved and not saved are one of them, so nobody loses
them by looking at another layout.

Every change goes through `layoutAtom`. It also puts the crop, the healing
brush and shaping away when the panel with their buttons goes out of sight.

A layout that was saved is a grid with a name, for one place. It is mended when
it is used, like the one that is on screen. So a panel that a plugin added since
then comes along, and one that is gone keeps its spot.

## The guide is a part of Fade

What people read to use Fade is Markdown in `apps/fade/guide`. `packages/guide`
reads it while Fade is built, and turns each page into a small piece of the app
that is loaded when it's opened. So the guide always belongs to the version of
Fade that it's in, and needs no connection. A link that leads nowhere stops the
build.

It is at the address `/guide`, a tab in the header. On a phone, that is in the
list behind the name of the app. Going back to Photos shows the same photo.

A page can be there in other languages too, as `<page>.fr.md` and
`<page>.ja.md`. Those of the tools are.

The **?** beside a tool, a panel or a module leads to its page. For what Fade
comes with, that is a page or a heading in `guide/tools`, and `guide-pages.ts`
says which. Tests make sure that none is missing, and that every slider is named
there in each language.

What other people made has a page too, at `/guide/modules/<module>`. Fade makes
it of what the module says of itself: its `guide`, its sliders, and how one of its
kind is used. Nobody at the studio wrote that text, so it is only shown as plain
text, never as HTML.

## A preset is a step

The preset of a photo is a step for all of it, right after the global one, which
says which preset it is. So it can be swapped or taken away without a trace, what
was moved by hand stays on top, and its strength is the opacity of that step.

- `withPreset` says what a photo would be with a preset. The row under the photo,
  pointing at a preset and pressing it all go by that, so what is shown is what
  one gets.
- While a preset is pointed at, `moduleLayerAtom` has two sets of values: the
  `settings` of the chosen step, and those `shown` on its sliders, which add the
  preset. Nothing is saved, and a step with a mask keeps its own. A key on a
  slider first brings its own value back (`useOwnKeys`), so that the preset never
  gets into the step.
- The pictures in the row are 400 pixels large. They're drawn one at a time, only
  once they're on screen, and only when no slider moved for 300 ms, so the photo
  itself always goes first.
- What is saved is what was done to the whole photo, added up over its steps.
  Steps that were painted, the crop, the lens and what was healed stay out.
- What was done to people is kept as `people` inside the one step of the preset
  (`src/lib/presets/people-look.ts`), for everyone in a photo. Only `drawnGraph`
  unfolds it, each as strong as it was times the strength of the step. So giving,
  taking, undoing and sharing a preset among photos know one step, as before.

## Viewers are an open list too

What shows a file in the middle of the window is a plugin: one for photos, with
their edits, and one each for videos, sounds, PDF files and texts. Each says
which files it takes, and the first that is on and takes a file shows it. Those
for other files than photos come from `packages/preview`, which Transfert shows
its files with, and Settings can switch them off.

## From a slider to the screen

```mermaid
sequenceDiagram
  participant S as Slider
  participant A as editActionAtom
  participant W as Worker
  participant D as Storage
  S->>A: adjust exposure
  A->>W: draw these overlays
  W-->>S: frame and scopes
  Note over A: at rest for 500 ms
  A->>D: save the draft
```

- One frame is drawn at a time. When edits come faster than that, only the
  newest is drawn.
- Steps before the one that changes are not drawn again. The engine keeps the
  last picture that stayed the same and goes on from there, also between the
  edits of one step ("What is remembered" in
  [`packages/images`](https://github.com/shikanime-studio/websites/tree/main/packages/images#what-is-remembered)).
- On screen, only as many pixels are drawn as the photo's place has. Up close,
  only the part in view.
- Effects that go by pixels, such as Pixel sort, sharpening and grain, would look
  stronger there than in the file. So the photo is then drawn at its own size and
  scaled down ("What a file will show" in
  [`packages/images`](https://github.com/shikanime-studio/websites/tree/main/packages/images#what-a-file-will-show)).
  While a slider moves it is drawn the quick way, and right again 150 ms after.
- The small picture of a photo in the grid is drawn from the same size, so that
  both look alike. Those of steps, versions and presets go by a photo of at most
  2048 pixels, which is `finestSmall` in `policy.ts`, as one photo has many.
- The scopes are counted on the graphics card, for each frame, and only those
  that are shown: in front of a space that is open, or switched on on a phone.
- An edit is noted in `localStorage` before it goes to IndexedDB, because a page
  that closes does not wait for a database. A note that is still there is added
  to, and not replaced.

## Exports

Every photo that goes out does so through `exportOne`, whether to files, to a
drive or to Transfert. Its steps become a version first, and
that version is marked once the photo has arrived. So the mark is on what is in
the file, even when someone edits during the export.

Fade kept each export of a project as a release before. `keepOldReleasesAtom`
gives those to the photos of the project that is open: the version that looked
that way is pinned, with the name of the release as its note. A photo that is
gone from the project has no versions, so what was kept of it stays in
`fade-releases` until the project is deleted.

## Large folders

The files of a folder are listed at once, by name and without opening them, so a
photo can be chosen before it is loaded. A thumbnail is made only for photos on
screen, and then for as many on both sides. The rest waits until someone scrolls
there.

- The filmstrip and the grid say which photos they have near the screen. The
  nearest that waits is next, so photos that were scrolled past are skipped.
- Three photos are decoded at once. While it is decoded, one of 45 megapixels
  takes 180 MB, and all of a folder at once would crash the tab.
- A thumbnail is cropped as its photo is (`src/lib/crop/stored-crop-atoms.ts`),
  on a canvas without the GPU, and made again when that changes.
- A photo with edits is then drawn with them, over its thumbnail, and again each
  time they are saved. That waits in a line of its own, one photo at a time, as
  each is on the graphics card for it.
- Thumbnails stay for five minutes after they leave the screen.
- The photo in the middle waits for none of them.
- A file is told by the ending of its name. Only one without a known ending is
  opened to look at its first bytes.

## Drawing

A format only decides how its pixels reach the first texture. JPEG is decoded by
the browser. A RAF (Fujifilm) or an ARW (Sony) has its sensor data read and
demosaiced, for X-Trans and Bayer, with the colors and the lens correction of
its camera. If those data are damaged or stored in an unknown way, the JPEG in
the file stands in, and a label in the bar above the photo says so. The small
photos say it before one is opened: `PhotoReader` tells from a few small reads
(`raw-check.ts`) how the data are stored and whether they are all there. It
never warns of a photo that can be read, and what only shows once all is read is
added then. Then every photo goes through the same plugins, in this order: crop,
lens, light, color wheels, RGB mixer, curve, color, color mixer, saturation
curves, color tone, vignette, noise reduction, presence, sharpening, pixel sort,
grain.

Each of these is a plugin in the page too, which a runner
([`packages/plugins`](https://github.com/shikanime-studio/websites/tree/main/packages/plugins))
starts and stops as it is switched on and off in Settings. It adds its module to
a list, and the panels, the search, the assistant and the drawing go by that
list. The worker always has all modules. Each drawing names those to use, so
switching one compiles no shader and needs no message of its own. What the edits
ask of the others is left out of the drawing, and stays in the edits.

What draws is a plugin itself, `fade.engine.worker`, and `src/lib/photos/engines.ts`
says what an engine is: the service `PhotoEngine`, and nothing of how it draws.
The first in the list draws. When another one comes before it, Fade ends the
worker of the old one and draws what is on screen again with the new one. An
engine can't be switched off, as Fade shows nothing without one, so **Modules**
doesn't list it. It reads every photo, so only engines of Fade itself can be
added. The contract still hands over files by reference, so an engine has to be
on the same device.

When the graphics card is lost, the next drawing starts a new engine and loads
the photo again.

## Effects that people write

Most effects of Fade are part of its code. Sharpening and grain are written the
way anyone writes one, in `packages/effects/own`, and are drawn by the same code
as those of others. They are made into shaders beforehand, so nobody waits for
that. An effect that somebody else wrote is not to be trusted, so it never runs
in the page or beside the photos.

```mermaid
sequenceDiagram
  participant P as Page
  participant S as Sealed worker
  participant I as Image worker
  P->>S: the TypeScript
  Note over S: no network, page or storage
  S-->>P: sliders and a shader, as text
  Note over P: checked against the contract
  P->>I: try it on a small picture
  I-->>P: it draws, or why not
  P->>I: draw the photo with it
```

- The code of an effect is never run as JavaScript. The worker reads it and
  follows it step by step, and knows no page, network or storage. Its frame
  allows none either, nor text that becomes code.
- Page and worker talk in Effect RPC, as with the other workers. The frame between
  them only passes it on.
- Only data leaves the sealed worker. The code of an effect is not needed again
  when a photo is drawn.
- The shader gets the photo, its sliders, the pictures that its code names and a
  drawing to write to, and nothing else.
- All loops of a pixel have 10,000 rounds together, and then they end. A graphics
  card can't be stopped, and an endless shader would hold up the whole screen.
- A drawing with added effects may take 20 seconds. Then its effects are switched
  off. If the tab did not survive a drawing, the next one switches them off as
  well, by a note that is kept while drawing.
- Those that are on are plugins like all others, `fade.<id>`. An edit names them
  by the id in their code, and stays valid without them.

The marketplace has two parts. One is a folder in the same package. What is
listed there is part of the code of Fade, so it was reviewed like the rest,
needs no server, and is there without a connection. It is no less sealed. An
effect remembers the text that it came with. By that Fade knows an update from a
change that someone made, and nobody has to count versions.

The other part is what people share, which Fade's server keeps and an admin
accepts (`src/lib/market`). `listedFrom` makes the same listed plugin of it, so
the rest of Fade doesn't tell them apart. The device keeps the last list, for
when there is no connection. A shared module has the id that its author's device
gave it, a UUID, and that is how `isSharedModule` knows one.

The code of an effect names a picture by the start of its SHA-256, as an edit
names that of a backdrop, and the file is kept in the same place. So the code
stays all that is read, reviewed and compared. A picture is made to fit in 600 kB
when it's chosen, and goes along when the effect is sent or kept in Boites.
The server checks that it is a picture, that it has that hash and that the code
names it, and keeps 10 MB for each person. It drops a picture with the last
version that names it. A device that lacks one asks the server for it by its
hash before it tries the effect (`bring-pictures.ts`), and checks what came.

An admin can stop a shared module. Every device that has it then counts it as off
(`off-atoms.ts`), without a change to what the person switched off. The server is
only asked for that once such a module is there.

A listed plugin is an effect, or a preset: settings for the modules of Fade,
with no code. One that someone adds remembers where it is from.

The page of modules is one list (`listModules`): the modules of Fade, what people
added, and what there is to add. A module has the same address before and after
someone adds it. Its tags are written with it: those of a rendering module in
`tool-looks.ts`, those of a listed plugin in its `about.json`. Whether it is
off, added or has an update are tags as well, worked out each time.

The list and the page of each show it on the open photo, also before anyone adds
it. A card in the list is drawn small, and once it's on screen. An effect is
made and tried for that as if it were added, and its picture has a graph of its
own, so the edits are not touched. A module of Fade is drawn with the sliders
that `tool-looks.ts` names, even while it is off. Without an open photo there is
one that Fade draws.

The sealed worker is in
[`packages/effects`](https://github.com/shikanime-studio/websites/tree/main/packages/effects).

## Modules with a panel

An effect only draws. A module in JavaScript can have a panel, and ask for more.
[`packages/modules`](../../../../../packages/modules/README.md) runs it in a
worker in the sealed frame, and `src/lib/live` is what Fade adds to that.

- **Capabilities.** A module names those that it needs: `look`, `know`, `edit`,
  or one address. It gets each only once the person said yes, in its own panel
  and with the buttons of Fade. Those take no answer for the first moment, as the
  question may come up under a finger. An "always" is kept by the id of the
  module, until its code changes.
- **Its panel is data.** The module says which texts, buttons and sliders there
  are, and `LiveBlock` draws them. So it can't look like a question of Fade.
- **Before it is added** it starts once in `live-trial.ts`, which gives it
  nothing of the person. What goes wrong there goes back to who wrote it: the
  person for a file, or the model that called `make_module`.
- **From the assistant.** It is an offer like an effect. One that wants an
  address is refused, so that it never gets at more than the assistant does.
- **One photo.** All capabilities are about the photo on screen. An edit is one
  more version, to undo.

### Modules that are tools

A module can also give assistants tools, beside a panel or instead of one. What
it says of itself has the name of each, what it is for and what it takes, so that
both are known without running it. `live-tools.ts` makes each one a tool like
those of Fade, named `module_<module>_<tool>`, for the assistant in Ask and for
those outside.

- **What goes in** is checked against what the tool takes before the module hears
  of it. **What comes back** is JSON, and told as what the module said, with its
  name. It is the word of someone else's code, so a model must not read it as
  Fade's.
- **It does what the module may, and no more.** A module that needs `edit` has no
  tool for an assistant that may only look. What one says may tell of the photo
  once the module needs `look` or `know`, so the person first allows that the
  provider learns of photos.
- **The question** stands in the chat for the assistant in Ask, and over the page
  for one outside. Who closes that has said no.
- **One call edits once**, so that it is one version to undo. A second edit in
  the same call is refused.
- **Late or stopped.** A call may take as long as `VITE_LIVE_WITHIN`, without the
  time that the person is asked. After that, or when the person presses Stop, the
  module starts anew: its code could go on and still edit.
- The model of the browser gets none of them, as it has room for little.

Fade's own tools are not modules of this kind, and stay in the page. They open
projects, compare versions and export, and no capability gives a module that
much.

### When it runs

It runs from when its panel is first on screen, or one of its tools is first
used, until Fade is closed, or it is switched off. One that no longer answers is
stopped, and can be started again.

## Troubleshooting

What says how Fade is doing is a module too, `fade.troubleshooting`, and off at
first. Its panel, its section of the settings and its record are there only while
it is on.

- **Fade tells, and the module listens.** `watch.ts` tells each request to a
  worker and each error, and `watch-page.ts` what nobody caught. The module asks
  for that as the service `Doings`, as a plugin asks for the list of panels.
  Nothing that Fade does knows whether someone listens.
- While nobody does, `Doings` only keeps the last errors and what still runs, in
  the memory of the tab. People switch the module on because something just
  failed, so it gets those first.
- While it is on, it also measures drags, and keeps its errors in
  `sessionStorage`, so that they outlive a reload.
- A part that few people need can be off at first like this one: `offAtFirst` in
  `off-atoms.ts` has its id, and `pluginsOn` of the settings those switched on.

## Finding people

A mask of people says who and what, such as the hair of the second person, and
not where that is. The edits hold no pixels, and the same step works on another
photo.

```mermaid
sequenceDiagram
  participant A as Atoms
  participant I as Image worker
  participant P as People worker
  participant F as Fade's server
  A->>I: draw the photo as it was taken, small
  I-->>A: bitmap
  A->>P: find people
  opt the first time
    P->>F: two models
    Note over P: checked against their hashes, then kept
  end
  P-->>A: maps of who and what is where, the faces
  A->>I: these are the people
  A->>I: draw the edits again
```

- The photo stays on the device. The models are fetched from Fade's own server,
  which hands them on from who made them, so nobody else learns that a photo is
  open.
- Frames do not wait: the step does nothing until its people are found. An
  export does wait, and fails with the reason if they can't be.
- The people are looked for again after five minutes away from a photo. Nothing
  of them is saved, but for how far their eyes are open, once a shoot is sorted.
- The worker goes when it has had nothing to do for a minute, and its memory
  with it.
- It is a plugin, `fade.people`, that can be switched off in Settings.

A mask of hair, or one that ends at the backdrop, is drawn finer than what the
models say. Near its edge, the colors of both sides are averaged, and a pixel is
as much of the person as there is of their color in it. That finds single hairs
on a plain backdrop without a larger model. A new backdrop then takes the old
color out of those pixels, so that no rim of it is left.

A photo as the backdrop isn't in the edits. A step has a `picture`, which is the
start of the SHA-256 of the kept file, and the file is in IndexedDB under that
name. So copied edits and versions share one file, and other devices can tell
that they lack it. For the image worker it is one more loaded photo, which each
drawing refers to. While it is loaded, or when it is missing, the plain backdrop
is drawn, but an export waits for it, and fails without it. A module can draw
with a picture when it has a control of the kind `picture`.

A module can also look at the people without having them in its mask, as the lamp
of **Relight** does. The map of them is blurred, and its slopes are taken for
which way each part of them faces. All else is a wall behind.

How they are found is in the README of
[`packages/people`](https://github.com/shikanime-studio/websites/tree/main/packages/people).

## Removing an object

A removed object is a spot, as a healed one is, with a `fill`: a grid of small
squares over it. Each square says how far away its pixels are copied from, and
how much lighter or darker they get there.

```mermaid
sequenceDiagram
  participant A as Atoms
  participant I as Image worker
  participant F as Filler
  A->>I: draw the photo around the object, as it was taken
  I-->>A: bitmap
  A->>F: what covers this?
  F-->>A: squares
  A->>I: draw the edits, with one more spot
```

- No pixels are kept, only the squares, at 14 bytes each. So a removal is a step
  as small as others, syncs with them, and is as sharp in an export as the photo.
- The filler first looks through a very small copy of the photo, from the edge of
  the object inwards. In larger ones it only looks near what it found.
- A place counts as strange if few pixels right beside the object have its
  colors, and strange places are avoided. Else a backdrop next to a person would
  soon go on into them, because plain places fit anything.
- A long object is cut into parts for that, each with what is beside it. Around
  someone who stands on a floor it is rare, but not at their feet.
- Neighboring squares overlap. How light each is gets worked out for all of them
  at once, so that a backdrop that gets darker goes on doing so.
- There is no model, so nothing is downloaded, and nothing leaves the device. The
  models at hand were too large, or their makers don't allow commercial use.
- Edits with a removal have a newer format. An older Fade leaves them alone,
  rather than showing a smear of one copied place.

### People in the background

One button removes them all, as one step. Everyone who covers less than a third
of what the largest person does counts as background, by the map of who is where.

- Each of them becomes a stroke of the brush, as one painted by hand
  (`lib/retouch/bystanders.ts`). It goes through them line by line, over the gap
  between their legs and a little below their feet, where the shadow is.
- It keeps away from who stays, and nobody's pixels are copied over a hole. So a
  thin rim can be left of someone right behind the costume.

## Filling a part with a model

What a removal can't make up, a model can. It runs at OpenRouter, on the account
of the person, so nothing passes through us and the studio pays nothing. The
code is in `src/lib/fill`.

```mermaid
sequenceDiagram
  participant A as Atoms
  participant I as Image worker
  participant O as OpenRouter
  A->>I: draw this part of the photo, before all steps
  I-->>A: bitmap
  A->>O: the part, its mask and the words
  O-->>A: picture
  A->>A: give it the colors of the photo around it, and keep it
  A->>I: draw the edits, with the picture on its step
```

- **It is a patch on the photo itself**, in fractions of the photo as it was
  taken. The engine lays it on before all steps, so each edit, the crop and the
  lens apply to it, wherever its step is in the graph. It shows only through the
  painted mask.
- **The picture isn't in the edits**, as that of a backdrop isn't. The step has
  the `picture`, and where it lies in the settings of the module `aifill`.
- **Little is sent**: the painted part with half as much again on each side, in
  proportions that the model knows, written anew as a JPEG without what the file
  says. `policy.ts` has the sizes and the models to begin with.
- **To companies that keep nothing**: each request says `zdr` and
  `data_collection: "deny"`. A model that none of them runs is refused by
  OpenRouter, and the page says to choose another one.
- **Models shift the colors** of all they return. What was not painted says by
  how much, for each channel, and that is taken back (`blend.ts`).
- **A paid picture isn't lost** when someone goes on to another photo: it is
  laid on once its photo is open again, while this page is open.
- **No assistant can start it**, as it costs money, and copied edits leave it
  out, as it fits one photo.

## Changing a shape

The strokes that bend the photo have an overlay of their own, as healed spots do.
`packages/images/src/engine/passes/reshape.ts` works out where each place of the
bent photo is taken from.

- A stroke is made of many small moves. Each of them bends one circle, so little
  that what is added to two places never differs by more than three quarters of
  how far they are apart. So nothing is ever folded or torn, every place is still
  there once, and it can be found back: tests check this for any strokes.
- A move fades out towards the edges of the photo, which so stay straight.
- The way from each place to the one it shows is kept for a grid of at most 512
  places along the longest side. It doesn't depend on how large the photo is
  drawn, so an export is bent just as the screen is.
- The grid is read where the photo is first drawn, and wherever a mask or a spot
  asks which place of the photo a pixel shows. So those stay on what they cover,
  as they do when the lens correction changes.
- While a stroke is made, only that one is worked out again.
- Edits with a bend have a newer format, which an older Fade leaves alone.

### Faces and bodies

The sliders for faces and for bodies are plugins of the kind `shape`. They are
given where the features of a face are, or both sides of a body at some places of
it, and answer with moves. So all of the above holds for them too.

- Whoever finds the people also says where the eyes, nose, mouth and jaw of each
  face are. Until then the sliders do nothing, and an export waits.
- Every move is worked out from where the ones before it have put the face. The
  right side is done between two halves of the left, so that a face stays even.
- Faces come before strokes. A stroke is made on a face as it is shown, so it
  keeps its place when a slider changes later.
- What is saved is only where the sliders are. The same step on another photo
  goes by the faces there.
- Bodies take one more model, which is only downloaded once a slider for them has
  been moved. Masks and faces don't wait for it, and work without it.

## Shapes on the photo

A linear or radial mask can be pulled at over the photo.
`apps/fade/src/lib/masks/shapes.ts` works out the next mask from the last one,
the part that is held, and the places of the photo that the pointer came from and
is at. It knows nothing of the screen.

- Shapes, spots and the red veil are put away and brought back together, by
  `areMarksShownAtom` in `src/lib/edits/edits-atoms.ts`. A new area, or the tool
  for spots, brings them back, since neither can be used unseen. The ring of a
  brush always shows, as it stands for the pointer.
- Every move starts again from the mask as it was when it was taken, so nothing
  is lost when the pointer goes beyond a limit and comes back.
- What is drawn goes through the same framing as the photo. So a shape stays on
  what it covers in a photo that is cut, turned, bent or zoomed, and its lines
  bend with the lens.
- A radial mask is a circle until it is stretched or turned. Only then do the
  edits have a newer format, which an older Fade leaves alone.
- The veil over what a step covers is drawn by the engine, with the coverage that
  the step itself has (`maskOf`).

## Moving the photo

`apps/fade/src/lib/photos/zoom.ts` says where the photo lies. The wheel and the
keys stop at its edges. A drag without a tool moves it until an edge is in the
middle, and the wheel and the keys take it no further out.

- A mouse also moves a photo that shows whole. A finger doesn't, as it sweeps to
  the next photo there. A photo that was only moved leaves the others in the
  middle.
- With the hand, a drag moves the photo whatever tool is in use, in
  `tool-atom.ts`. It is taken in the bar over the photo or with `H`, and lent
  while Space is held. The tool waits, its marks go, and shapes stay in sight but
  don't catch the pointer.
- The other button of the bar, or `V`, goes back to what waits: selecting, or the
  tool in use, whose icon it has. Taking another tool or leaving Edit puts the
  hand away as well.
- Selecting still moves the photo by a drag that starts on no shape.
- The target of the bar, or `T`, lies over the other tools in the same way
  (`takenToolAtom`): a drag then changes the color under it.
- Space presses the control that the keyboard is on. It only moves the photo
  once the pointer goes over it, or while no control has the focus.

## Grading on the photo

A press on the photo takes hold of its color, and a drag changes what is chosen
over the photo. `apps/fade/src/lib/pull` has all of it:

- `pull.ts` computes. A `Grip` says what to set once the pointer went some way.
  It reads the curves as they are (`PlotCurve`), and no names of their points.
- On a curve over hues or strengths, the two points beside the color move, each
  by how near it is, so that the curve follows the pointer. On a tone curve, a
  point within 0.06 moves, or a new one is added.
- A wheel is chosen by how bright the color is: Lift, Gamma or Gain.
- `hold.ts` has the states of a press. The color is read by drawing the photo
  up to the module, which takes a moment. A drag that is over before that still
  counts.
- The color is the one that the module is given (`colorGiven`), not the one on
  screen, so dragging the same place twice moves the same points.
- `VITE_PULL_REACH` is how many pixels take a value from nothing to all.
- A second finger takes the drag back, and pinches the photo.

## Sorting a shoot

Sorting looks at each photo once, in the small picture that the camera put in
it, because developing a RAW file takes much longer. It measures:

- **Sharpness:** how much of an edge lies within one pixel, among the steepest
  edges. Light and contrast don't change it. Where there are faces, only they
  count.
- **Eyes:** the height of an eye by its length, from the outlines that finding
  people gives. The wider eye of each person counts.
- **Look:** 16 by 16 colors. Two photos are similar when their light and dark
  match, also with the camera moved a little.
- **Light:** how much is plain black or white, and how wide the range between is.
- **Digest:** a hash of the file, which only an exact copy shares.

The numbers are kept in IndexedDB for each photo. What they mean, such as from
where on a photo is blurry, is decided in `src/lib/shoot/shoot.ts` when they are
shown, so a better limit needs no second look. So are the quality of a photo in
`quality.ts`, and the stars that Fade suggests in `suggest.ts`.

## The scenes of a shoot

`src/lib/scenes/scenes.ts` puts the photos in the order they were taken, and
decides at each pause whether another scene starts:

- **Under 90 seconds:** never.
- **Over 25 minutes:** always.
- **In between:** when the looks of the photos before and after have too little
  in common, by how much of their colors is the same. That is the look that
  sorting found, so nothing is downloaded or measured again. Without it, a
  scene ends after 8 minutes.

The limits are in `src/lib/policy.ts`. What someone changes is kept in the
browser as a mark on the first photo of a scene: it starts one or it doesn't, and
what the scene is called. The mark goes by the name of the photo and when it was
taken, because the size and the date of a file change when stars are written
into it.

## Framing people

Choosing a framing crops to the people in a photo, and **Level** straightens it.
`src/lib/crop/autocrop-atoms.ts` does either to the chosen photos one after the
other, as one change that is taken back at once. For each photo:

1. The people plugin finds the parts of people and their faces. Without the
   plugin, a photo is only cut to its shape around its middle.
2. To level a photo, `tilt.ts` runs in the web worker that also checks photos.
   It gathers long edges that are nearly upright or level, and says by how much
   they lean. People are left out of it, because they lean on purpose. With too
   few lines it says nothing, and the angle stays. Who was framed stays so.
3. `frame-people.ts` turns the people with the photo, and puts the smallest frame
   of the wanted shape around them. Who is much smaller than the largest person
   isn't counted. When not all faces fit, the largest person decides.

The result is an ordinary crop. All limits are in `src/lib/policy.ts`, and none
were set by a real shoot yet.

## Watching a folder

`src/lib/watch/watch-atoms.ts` takes in photos that other programs save in the
folders of the open project:

1. `FileSystemObserver` tells that something changed in a folder. It doesn't say
   reliably what, so the folder is listed again.
2. What was there when the switch went on is not new. Neither are files that Fade
   exported, nor those that aren't photos by their name.
3. A file is taken once it stayed the same for `PAGE_POLICY.rest.arrival`, as a
   program may still write in it.
4. It goes in the project, and on screen, as a photo of a camera on a cable does.
   Both tell `arrivedAtom`.
5. `like-last-atoms.ts` gives it the edits of the photo that came before, as
   pasting does. The first one gets those of the photo on screen. A photo that
   has edits already is left alone.

A folder that can't be read is tried again every `PAGE_POLICY.round.waiting`, and
what came meanwhile is still new.

## A camera on a cable

A browser can't control a camera everywhere: two of them have no WebUSB, and a
Mac keeps the camera for itself. So the program of
[`packages/companion`](https://github.com/shikanime-studio/websites/tree/main/packages/companion)
does it with gPhoto2, which runs beside it as a program of its own.

```mermaid
flowchart LR
  CAMERA[Camera] -- USB --> GPHOTO[gPhoto2]
  GPHOTO -- file --> COMPANION[Companion]
  COMPANION -- parts over localhost --> TAB[Fade's tab]
  TAB -- kept --> COMPANION
  TAB --> PROJECT[Copy in the open project]
```

- **No photo is lost.** It stays on the card. The companion has a copy too, until
  the page says that the photo is in the project. The next tab gets what is left.
- **One photo after the other.** The page takes the next one once it has kept the
  one before. It never has two in memory. `PAGE_POLICY.camera.largest` is the
  most that it takes as one.
- **When it can't be kept**, such as on a full disk, Fade says why and tries
  again every `PAGE_POLICY.round.waiting`.
- **Several cameras at once.** Each has a gPhoto2 of its own, and all photos come
  over the one connection.
- **Names come from the photo.** `src/lib/camera/shot-name.ts` calls it after the
  model and the time in its EXIF. Cameras count files each in their own way, and
  in Fade one name with two endings is one photo.
- **The screen follows** as long as it shows the newest photo, and nobody chose
  several.

## A TIFF beside each photo

Fade works with the edits in IndexedDB, which has them at once. For photos in a
folder of the computer, `src/lib/edits/sidecar-atoms.ts` also saves each edited
photo as `<name>.fade.tif` beside it. It does so when the edits rest for five
seconds, or when someone goes on to another photo, as drawing takes seconds of
the graphics card.

- The TIFF is the finished photo at full size, drawn as an export is: with 16
  bits, or in HDR when Export is set to that. It has no layers, which would make
  it several times larger.
- Its XMP has one element, `edits`, in the namespace
  `https://fade.shikanime.studio/ns/1.0/`. It is JSON: for the id of each
  project, and for the name of each file in it, the format and all versions.
- A RAW and its JPEG share the file, and so do two projects with the same photo.
  Each has its own place in the notes, and the picture is the look that was
  edited last. What Fade can't read there, from a newer version, is never
  written over.
- When a project opens, the edits of the file and those of the browser are put
  together like those of two devices, by `edits-merge.ts`. Nothing is lost when
  the folder was used on another computer in between.
- Edits of a project that this browser doesn't know are taken for a photo that
  has none yet. That is how a folder brings its edits to another computer.

The notes are the last part of the file. `changeTiffNotes` in
`packages/images/src/codec/marks/tiff-notes.ts` reads only them, however large
the picture is, and can change them without touching it. A TIFF without notes was
made by another app, so Fade leaves it alone.

The copies in the browser have no such file. A synced project has them in its box
in Boites, with a small picture.

## Sync and sharing

Any project can be synced, and any synced project can be shared. Its files are in
one box in the Boites of its owner, which has the id of the project.
`src/lib/box` keeps the box and the project on a device the same, in rounds:
after a change, and every 30 seconds while the page is seen.

- **`compareBox` in `box-files.ts`** tells which photos came, went, or are still
  to be sent. Each photo of the project remembers its file in the box, so what
  has gone from there was removed by someone, and what the box never had is new.
  An empty box takes away only the photos that were nowhere but there. What the
  device has in a folder of its own stays, and is sent again.
- **`box-sidecars.ts`** does the edits and the rating of each photo. They are in
  the notes of `<name>.fade.tif`, as beside a photo on the computer. A write names
  the revision that it read. Whoever comes second is refused, reads again and
  merges, so two lines of edits both stay.
- **The picture in it is small**, 1024 pixels at most, since a box shares its room
  with everything else of its owner. It is drawn again only when the photo looks
  different. For a rating, only the notes change. A device that can't draw edits
  sends them with the photo as the camera made it.
- **A rating** is compared with the one that both sides agreed on last, which is
  kept in IndexedDB. So a star that someone takes away stays away.
- **Who can only look** takes everything in and writes nothing.
- Fade's server is asked for the role every five minutes, and again when Boites
  refuses something, as it knows why.

`box-round.spec.ts` plays random stories of three people against files in memory,
and checks that all of them end up with the same photos, edits and stars.

## Rating and filtering

Ratings are kept by the same key as the edits of a photo, but not in them: a
star is no version to go back to. Under them is what the files say, read once
when a place opens:

- `packages/images/src/codec/marks` reads stars and flags from the XMP and EXIF
  of a JPEG, of the JPEG in a RAF, and of the TIFF beside a photo. XMP goes
  before EXIF, since many apps change only XMP. The TIFF goes before what is in
  a RAW.
- Stars are `xmp:Rating`. The standard has no flags, but it has good and bad
  takes: `xmpDM:good`. A photo without it is unmarked.
- Only what is not in the file yet is kept, so a flag from a file stays when Fade
  gives the stars, and what another app changes later is seen.
- Files are not trusted. A packet is checked to its end before any of it is
  believed: tags that don't match, prefixes nobody declared, entities of its
  own, a value said twice, or more than 32 MB or 64 levels make it say nothing.
- A project also shows TIFFs that came after its photos were added.

`src/lib/ratings/writing-atoms.ts` writes them a second after the last one, one
photo at a time. A rating is kept on the device first, with a note that it goes
to a file, so a page that closes goes on with it on the next visit.

- `rateJpeg` finds which bytes to change. It takes the room that apps leave at
  the end of a packet, so in most photos no other byte moves. A photo without a
  packet gets one, before the list of other pictures that phones put in it.
- EXIF only has the stars, as `Rating`. Without it, the first directory is
  copied to the end with one entry more, as moving what is there would break
  the notes of the camera.
- `patch` writes the bytes over the revision that was read. The whole file is
  then compared with what it should be, and the old one goes back if it differs.
- A photo keeps its edits whatever its size and date are, as a project has ids
  of its own. Sync also takes a photo for the same when it had the size of now
  or of when it was added. The order by date goes by when a photo was taken.
- A JPEG that has no room for stars, was not in the drive before it got them,
  and is on two devices, counts as two photos for sync. Its edits then stay on
  each device.

## What a photo says

Title, description, keywords, author, copyright, date, place, city and country
are only in the files: Fade keeps no copy. `src/lib/details` reads and writes
them, and `packages/images/src/codec/details` knows where each of them goes.

- A photo has them inside: in EXIF where that has a tag for it, and in XMP. A
  RAW, a photo whose notes are damaged, and one larger than
  `VITE_WRITTEN_BYTES`, has them in the TIFF beside it. There, an empty one says
  that there is none, as the photo itself may still have one. What is beside it
  goes before what is inside.
- `codec/containers` knows where PNG, WebP, TIFF, HEIC, HEIF and AVIF keep notes.
  In a HEIC, longer notes go to the end of the file and the lists of it, which
  come before the picture, tell where all is then. In a TIFF, tags that grow go
  to the end too. The picture is compared before anything is written.
- Nothing writes into a RAW: not by its type, and not when a DNG or another TIFF
  with a sensor in it is named `.tif`.
- Texts are read from XMP before EXIF, as with stars. The date and the place are
  read from EXIF first.
- `editExif` changes EXIF where it is, and moves only the values that grew. What
  was there is wiped. It then reads all other tags again and refuses when one
  has changed, so that the notes of the camera stay whole.
- A new place takes the height, direction and time of the old one out.
- Each change is a function of what a photo says now (`changes.ts`), so that it
  can go to several: keywords are added and taken out, and dates are moved.

## The filter and the order

`src/lib/library/shown-atoms.ts` is where the filter
and the order apply. The grid, the row of photos, the arrow keys and choosing all
use the files it shows, so nothing goes to a photo that nobody sees. When a
rating or a new filter hides the photo on screen, the next one takes its place.

Which photos have edits is read when the filter changes or all photos show. If
it followed each edit, a photo would leave the filter during its first one.

Matching colors draws a photo at 128 pixels with its sliders in other places,
sees what each of them changes, and moves them all until the picture has the
brightness, contrast and color of the other. What comes out are the sliders'
values, as one version. To match only the backdrop, it leaves people out of both
pictures, and the step has a mask of what is behind them. Those pictures are
drawn without the crop, because people are found in the photo as it was taken.

While the photos are shown by scene, `seriesToMatch` gives each scene a photo of
its own to go by. Only photos that show the same place are matched (`inCommon`),
as one before a white wall would spoil one before a dark one.

## Assistants

An assistant reaches Fade in one of two ways, which are the same for every app:
at the address `/mcp` of Fade, or through a program on the same computer. The
tools of both are in
[`packages/mcp`](https://github.com/shikanime-studio/websites/tree/main/packages/mcp),
and the program is the
[companion](https://github.com/shikanime-studio/websites/tree/main/packages/companion#use-the-apps-from-an-assistants-own-app).
A page can't be called from outside, so the page is the one that connects.

```mermaid
sequenceDiagram
  participant A as Assistant
  participant S as Fade's server
  participant R as Room of the person
  participant F as Fade's tab
  F->>R: connect, signed in
  A->>S: fade_view_photo, with a token of Accounts
  S->>S: check who it is for
  S->>R: the same, without the token
  R->>F: view_photo
  F->>R: a preview, drawn by the worker
  R->>A: the preview, as a picture
```

The room is a Durable Object. It sleeps while nobody asks, and keeps nothing of
what is asked or answered. Whole files never go this way.

Through the program, there is no server while Fade is open on the same computer:

```mermaid
sequenceDiagram
  participant A as Assistant
  participant P as Companion
  participant F as Fade's tab
  F->>P: connect to 127.0.0.1
  Note over P,F: each proves that it has the key from Accounts
  A->>P: fade_view_photo, over MCP
  P->>F: view_photo
  F->>P: a preview, drawn by the worker
  P->>A: the preview
```

When Fade is not open there, the program calls the address itself, as in the
first picture. See [how it finds the
app](https://github.com/shikanime-studio/websites/tree/main/packages/companion#how-it-finds-the-app).

A tool names a photo by an id that only Fade can read. It says nothing of where
the photo is kept or drawn, so both can move without changing a tool.

An assistant edits with the same commands as the interface, from
`edit-commands.ts`. One call is one version, or nothing when a command is
refused. It names the version that it looked at, and is refused when the user
made another since. The page, not the program, keeps the rules: it answers
editing tools only with **Look and edit** chosen, and asks before each export.

Each thing that an assistant can ask for is a plugin, which adds its answer to a
list. One that comes with Fade is still offered when it is switched off, since
the program knows it by itself. The answer then says that the user switched it
off.

Each rendering module has a tool too, such as `adjust_light`. `module-tools.ts`
makes it from the sliders that the module declares, so nobody has to write one.
The page tells the program and the room which there are, again after each switch,
and they offer those and no others. It runs the same commands as `edit_photo`,
and the page checks the range of each slider before anything changes.

## Asking for an edit

"Ask for an edit" is an assistant that lives in the page. Its chat is a panel,
and on a phone a bar under the photo. `AskMemory` holds the conversation, so an
answer goes on while another tab or page is in front. It is kept in memory only,
and one chat goes across photos. It has three parts, and
[`packages/harness`](https://github.com/shikanime-studio/websites/tree/main/packages/harness)
holds the first two, so that other apps can have it as well.

```mermaid
flowchart LR
  CHAT[Chat in Fade] -- ACP --> PI[Pi, the agent loop]
  PI --> MODEL[Model of the browser]
  PI -- account of the person --> PROVIDER[Provider]
  PI -- MCP over ACP --> TOOLS[Fade's tools]
  CHAT -- ACP over localhost --> COMPANION[Companion]
  COMPANION -- ACP --> OWN[Codex]
  OWN -- MCP over ACP --> TOOLS
  TOOLS --> EDITS[Edit commands]
```

- **The loop** is Pi. It asks the model, runs the tools that it names, tells it
  what came of them, and stops after a number of rounds: six for the model of
  the browser, and `PAGE_POLICY.ask.mostRounds` for one at a provider. For a
  provider it runs in a web worker, `src/workers/thinking.worker.ts`, so a long
  answer never holds up the photo.
- **The model** is the one that Chrome brings, through its Prompt API, if there
  is one. That API knows no tools, so the harness describes them in the
  instructions and holds the answer to a JSON Schema. It is not there in
  workers, so with this model the loop runs in the page. The code is only loaded
  when the chat opens.
- **An account at a provider** is the other way to a model. Pi then talks to
  OpenRouter or Hugging Face from the browser. No server of ours takes part.
  Failures are told apart by their status, and the words of the provider are
  dropped, as they could repeat the key.
- **An assistant on the computer**, Codex, takes the place of the
  loop. A small program,
  [`packages/companion`](https://github.com/shikanime-studio/websites/tree/main/packages/companion),
  starts it and leaves it nothing but Fade's tools. `companion.ts` looks for that
  program only once the person pressed **Connect**, as the browser then asks them
  whether Fade may reach their computer. What such an assistant is told goes to
  its maker, so it has to ask before it sees a photo, like a provider.
- **Signing in** is the only way to give Fade such access: nobody pastes a key.
  [Which providers
  fit](https://github.com/shikanime-studio/websites/tree/main/packages/harness#which-providers-fit)
  has the rule.
  `SignIn` of the harness does it, with OAuth and PKCE, in a window of its own:
  the page `/signed-in` changes the code in its address for the access, and
  closes the window. The server that sends that page can see the code, which is
  worth nothing without the secret that stayed in the browser. Hugging Face asks
  our site who is asking, at `/.well-known/oauth-cimd`, so nothing is registered
  there.
- **The access is sealed** on the device by `access-store.ts`: encrypted in
  IndexedDB, with a key of the browser that no script can export. It is opened
  only for a request. That keeps it out of `localStorage`, reports and synced
  settings. It does not stop a script that runs in Fade's own page, which could
  open it the same way, nor a program that copies the whole folder of the
  browser. Only a server that holds the access could stop the first of these,
  and it would then see all that is asked.
- **The list of models** comes from each provider when it is shown, without those
  that can't use tools. When a provider does not answer, a few that the harness
  knows take its place. The chosen model is kept in
  `localStorage`, which holds nothing secret. If it can't
  answer any more, the model of the browser does, and else the first one of a
  provider.
- **Each way to a model is a module**, with a switch in **Modules**: the model
  of the browser, each provider, and the assistants of the computer.
  `own-answering.ts` has them, and a plugin adds each to a list. To answer, a
  module only has to open something that talks ACP, and it lives for one
  conversation. So nothing else in Fade knows where the model is, and it can move
  to another program or a server. When the chosen one is off, the next answers,
  and the choice is back once it is on again.
- **The tools** are those that Fade has for [any other
  assistant](#assistants), with the same answers. The page serves them as an
  MCP server, over the ACP connection. `ask-tools.ts` fills in the version that
  an edit goes on from, and calls the photo on screen `on-screen`. The model of
  the browser has little room, so it gets the modules with few sliders, and
  `view_photo` if it can look at pictures.
- **Fade has no prompt of its own.** What an assistant has to know is said by the
  tools: `instructionsFor` of `@shikanime-studio/mcp/fade`, the same in Ask and
  over MCP, and the description of each tool. How it talks, and what it
  remembers, is up to the model. With each ask goes where the sliders are
  (`ask-words.ts`). When a chat is too long for the model, Ask says so and
  offers a new one.
- **Pictures** that people add are drawn anew in the page, as small JPEGs, so
  nothing else of the file goes along. They and `view_photo` are only there for
  models that take pictures.
- **The photos stay private** until the person allows a provider to see them.
  Until then `list_photos`, `get_photo` and `view_photo` wait for that answer
  (`looking.ts`), no other photo can be named, and the name of the one on screen
  is taken out of all that is told. The answer is kept with the accounts, for
  each provider, and a switch in the settings takes it back.
- **Skills** are files of the open standard [Agent
  Skills](https://agentskills.io). Those of Fade are in
  `src/skills/<name>/SKILL.md`, and a test checks that they name only settings
  and tools that there are. Those of the person are in `localStorage`. The model
  knows their names and when to use them, and reads one with `use_skill`. The
  model of the browser has no room for them.
- **What it makes.** With `make_effect`, `make_module` and `make_skill` a model
  at a provider makes what Fade lacks. An effect is compiled in the seal and
  drawn once, as one that a person writes, and its mistakes go back to the
  model. What works is only an offer (`offers.ts`) with a picture in the chat.
  No tool can keep it: that is `keepOfferAtom`, which only the button calls. It
  then adds the effect, marked with `madeBy`, and edits the photo with it as one
  more version.

Both sides talk over ACP, in the page or to the worker. The harness can then move
to a server without a change in Fade.

Every edit names the version that the one before it left. When the user edits
that photo meanwhile, the next one is refused, and the ask ends there. Undo goes
back to the versions from before the ask, on each photo that it changed, as long
as nobody edited them since.

### Changing an effect by asking

The page of an effect has a field that changes the effect itself
(`src/lib/making`). It uses the same harness and models, with one tool,
`change_effect`, which takes the whole new code.

- **It is tried like any other.** The sealed worker reads the code, and the
  graphics card draws with it. What goes wrong is told to the model, with the
  line, and it mends that within six rounds.
- **What the model knows** of writing effects is `EffectWriting` of
  `packages/effects`. A test checks that all it names is there, and that its
  example works.
- **A version is a draft** until the person keeps it. It is shown like a module
  that someone tries, and each ask goes on from the one before.
- **Somebody else's effect stays.** The new one gets an id and a name of its own,
  and says in the first line of its code what it was made from. So that goes
  along to a file, a drive and the marketplace. One's own effect is replaced.
- **The code can come from anybody**, and so could have words in it that are meant
  for the model. All that they can reach is that tool, so the worst is an effect
  that nobody wants.

## The server

The server only sends the page and signs people in, with Better Auth and a small
D1 database, as every app does. See [Sign-in](../identity-mesh.md). A sign-in
that fails, or that is called off, ends on `/sign-in-failed`, in the language of
the reader. Photos and edits never go there.

The devices of a person find each other there too, see
[Folders of other devices](#folders-of-other-devices).

It also keeps **the projects that are synced or shared**: their name, who is in
them and in which role. The page of all projects lists them with those of the
device, by `src/lib/projects/project-entries.ts`, and the window **Share** invites
people. Both ask the server at `/rpc`, with the calls of
`packages/fade-sdk/src/contract.ts`. A project that was never synced or shared is
not known there.

An invitation is for an email address. Only who signs in with it finds it, once
Accounts has checked it, and an answer removes the row. It ends after 14 days.

It keeps **what people share** too, in `src/lib/market`. A module keeps its id,
and each time it is sent is a new version, for one of two audiences:

- **The marketplace.** An admin accepts one version, the one that they saw, and
  it never changes after that.
- **Who has the link**, which is the address `/modules/<id>`. The version is
  there at once, and the page says **Not reviewed**, as nobody at the studio
  looked at it. A newer one takes its place. It is on no list, but it can be
  reported and stopped like the others. Once the marketplace has a version, the
  link leads to that, and there is no other one behind it.

A version that nobody looks at any more loses its code. Whether someone is an
admin is asked of Accounts each time, and nothing happens while Accounts is
away. The server reads the settings of a preset, but never runs an effect: that
is made in the seal, on the device of who sends, reviews or adds it. This is why
an effect that nobody looked at can do no more than one that was accepted. Only
the number of times that a module was added is counted.

Another app leads here with `/?link=<transfer>`. Fade copies the photos into the
browser's storage, into a project of their own. A link that was taken in before
is only opened. The page asks Transfert itself at
`/rpc/links`, with the calls of
`packages/transfert-sdk/src/links.ts`, and takes the
files from `/api/t`. Transfert lets Fade's pages read both with its cookies, by
which it knows who gave the password of a link.

People are known by their id in Accounts. A project has one owner, which the
database checks. Making it again with the same id gives the one that is there. No
other app reaches projects.

| Route                  | What it does                                   |
| ---------------------- | ---------------------------------------------- |
| `/`                    | the projects; `?new=true` starts one           |
| `/project/<id>`        | one of them, with `?workspace=`, `&photo=`, `&only=` and `&modal=` |
| `/projects`            | leads to `/`, for links from before            |
| `/settings`            | settings; the photos and an assistant go on    |
| `/modules`             | all modules, on, off or to add; `?tags=` and `?find=` narrow the list |
| `/modules/<id>`        | what one does to the open photo, and its switch. The link to one that is shared |
| `/modules/send`        | sharing one's own, and how what one sent fared; `?module=` chooses |
| `/modules/review`      | what people sent and reported, for admins |
| `/api/models/<id>`     | hands on a model that finds people             |
| `/shared`, `/shared/<id>` | lead to `/`, for links from before           |
| `/rpc`                 | what these pages ask, for who is signed in     |
| `/rpc/boites`          | a token for Boites, for a page of Fade         |
| `/boites`              | the window where someone lets Fade use Boites  |
| `/rpc/sorties`         | someone's sorties, and sending photos to one  |
| `/sorties`             | the window where someone lets Fade send to them |
| `/rpc/transfert`       | making, emailing and ending a link of Transfert |
| `/transfert`           | the window where someone lets Fade send with it |
| `/api/devices`         | the room where the devices of a person meet    |
| `/api/auth/*`          | Better Auth: signing in and out, and the session |

## Why it is like this

- **Synced edits are files beside the photos.** Any place can hold them, so
  another drive needs no server of its own for sync. A file is only replaced
  over the revision that was read: who comes second reads again and merges.
  Versions never change, so merging keeps them all. Of pins, titles, notes and exports,
  which do change, the latest counts.
- **A synced file says its format.** Fade leaves alone what a newer Fade wrote.
- **Photos stay on the computer** unless a project is synced or shared, so there
  is little to upload, pay for or leak. The other exception is an assistant that
  the user connects: it gets previews, which may pass the server of Fade, and its
  maker sees them.
- **Fade does not know where a photo is.** It reads a `Place` through the `Vfs`
  service of `packages/vfs`: a folder that the user picked, the browser's own
  storage, a folder of the drive, or a project made of those. Another place is
  another `Vfs`.
- **Each export format is a plugin too.** It has the name, the extension and what
  a browser must be able to do. JPEG can't be switched off, so that there is
  always one to fall back to. A format that was chosen and then switched off is
  still remembered.
- **An export has more than the screen shows.** The GPU gives its numbers with
  up to 32 bits, in the colors of the file, and not through a canvas, which has
  8 bits and stops at white. What was chosen for one format stays as it was, and
  each format takes of it what it can do.
- **A watermark is no edit.** It belongs to who exports, not to the photo, so it
  is in no version and in no step. `drawMarked` gives it to each export at the
  last moment, and `engine/passes/deliver.ts` of `packages/images` lays it on
  the finished photo, in the colors and at the white of the file. The page draws
  it over the preview with the same functions. When its logo is gone, the export
  fails and says so, because nobody would notice a missing watermark in time.
- **Each drive is a plugin.** It says how to reach its files, how to connect it
  and what to tell when that fails, and the settings, the sync, the exports and
  the projects go by that. A project keeps the id of the drive that its photos
  are from. When Fade has no drive with that id, those photos are left out, and
  are back with the drive.
- **What someone adds is on their device, and they sync it one by one.** It goes
  by the rules of a project: nothing is sent until they turn on **Sync with
  Boites** for a module, and a change, a sign-in or another device never turns it
  on. Each synced effect, preset, action and module with a panel is a file in
  `Fade/Plugins`, and arrives on each device where they are signed in and let Fade
  into Boites. `src/lib/kept` compares them in rounds: after a change, when the
  network is back, and every five minutes while Fade is on screen. For who syncs
  no module on a device, Boites is asked only while they are on **Modules**, which
  is how a new device finds what the others synced. Each device remembers, by
  person, which modules are synced and what both sides had last, and `verdictOn`
  tells from that what to do. So nothing is written over what this device has not
  seen, a module that is only here is left alone whatever is in Boites, and what
  one person syncs never goes to another in the same browser.
- **Deleting a synced module deletes it everywhere, and no longer syncing it
  deletes nothing.** Its file then only says which of the two it was, without the
  code, so that a device which was away hears of it. After the second, each device
  keeps its own. A missing file deletes nothing, and a change made elsewhere since
  wins over the deletion.
- **A new step that is asked for on the page of a module waits for the editor.**
  Edits load and are saved there. `askedStepAtom` keeps what was asked for, and
  the editor adds it once the edits of the photo are there, then shows its
  sliders.
- **Code comes along, and consent doesn't.** A module that arrives is one that
  the same person added elsewhere, and it runs in the seal like there. What it
  may do, what it keeps and whether it is off stay with each device.
- **The drive comes last.** A photo is looked for in memory (128 MB), then in
  the browser's storage (4 GB), and only then in the drive, so it is downloaded
  once. A copy is named after its content, so it is never out of date. Folders
  are remembered as they were last seen, for when there is no network. An export
  takes the same way back: it is in the browser before it is sent. The parts are
  in
  [`packages/vfs`](https://github.com/shikanime-studio/websites/tree/main/packages/vfs#tiers),
  and `src/lib/drive/drives.ts` puts them together.
- **Synced edits do not wait in the browser's outbox.** Their sync has to hear
  from the drive that another device was first, so that it can merge. They are
  in IndexedDB in any case.
- **Files go straight to Boites, and not through Fade's server.** The server
  keeps the permission that Accounts gave, and hands the page a token that counts
  for Boites only and for ten minutes. So files cost Fade no processor time, and
  a page never holds a key that lasts. The page asks for it in
  `packages/foundation/src/boites/access.ts`, and `/rpc/boites` answers.
- **The files of a project are in the Boites of its owner.** They are in one box
  with the id of the project. Boites knows no projects, so Fade's server looks up
  the role of who asks, uses what the owner allowed, and hands the page a pass for
  that box: to look for a viewer, to change for the others. This is `openFiles`,
  in `src/lib/project-files/server.ts`, and `projectDrive` puts the files behind
  the interface of a drive.
- **The owner allows it once, by letting Fade use Boites.** It holds while they
  are away. It ends when they take it back in Accounts, or when nobody used it for
  30 days. A pass that is out by then works for ten minutes at most.
- **The permission is asked for in a window of its own.** The page with the open
  photos stays, as a browser may not give a folder back after a reload. The
  window is the page `/boites`, `/sorties` or `/transfert`, which signs someone
  in first where that is needed. Each is a `permissionFor`, in
  `packages/foundation/src/access/permission.ts`.
- **Photos for a sortie go straight to Transfert.** Fade's server asks Sorties,
  which makes the link and hands back a key that only fills that one. The page
  puts the photos there itself, and nobody on the sortie hears of them before the
  last one arrived. The token for Sorties never leaves the server.
- **A link is made in Fade, and not in Transfert.** Who exports should not have
  to leave their photos for it. Fade's server asks Transfert for a link and for
  a key that only fills that one, and the page puts the photos there. A link that
  was begun and never finished is taken back when its window closes. What a link
  says is set when it is made, so changing it after a failed try makes a new one.
- **Fade no longer opens the drive that Transfert had.** A project from then
  keeps its photos and their edits, and says why the photos don't show. It is
  `isFormer`, in `src/lib/projects/projects.ts`, that tells.
- **Only copies can be removed.** Fade deletes nothing in a folder that the user
  picked.
- **Of an original only its rating is changed**, and never of a RAW: other apps
  look for it there. All else that Fade does stays apart. A browser can't change
  part of a file that the user picked: it copies the file, and puts the copy in
  its place. `packages/images` can also edit other fields on a private copy and
  save it back, but no screen of Fade uses that yet.
- **A folder is a handle in IndexedDB**, the only place that can keep
  one. The permission to read it may not last, and a page may only ask for it
  in a click, hence the button.
- **Shaders are TypeScript**, so unit tests call them as functions.
