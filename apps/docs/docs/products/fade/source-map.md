---
position: 7
label: Source map
---

# Fade source map

Look up which file holds what, and what Fade keeps in the browser. To run Fade,
see [Develop Fade](./develop.md).

## Files

All paths are in
[`apps/fade`](https://github.com/shikanime-studio/websites/tree/main/apps/fade).

| Path                       | What it holds                                       |
| -------------------------- | --------------------------------------------------- |
| `src/lib/edits/edits.ts`         | the edit model: overlays, versions, forks. Pure     |
| `src/lib/edits/subjects.ts` | what a command works on, as another thing starts a version. Pure |
| `src/lib/edits/trail.ts` | where undo and redo go. Pure |
| `src/lib/edits/trail-atoms.ts` | undo and redo on the photo on screen |
| `src/lib/edits/marks.ts`         | pins, titles, notes and exports on versions, and merging them. Pure |
| `src/lib/edits/exports.ts` | which version was exported, and whether it changed since. Pure |
| `src/lib/edits/edit-graph.ts`    | overlays, splits and branches, and moving them      |
| `src/components/edits/StepGraph.tsx` | the steps as a `StudioGraph` of the design system |
| `src/lib/edits/grading-points.ts` | the points and wheels for color that people move, name and add. Pure |
| `src/lib/edits/tone-strip.ts`    | which tones they are for, as a strip to pull at. Pure |
| `src/lib/edits/transactions.ts`  | which step an edit goes to, or starts. Pure         |
| `src/lib/edits/photo-parts.ts`   | what a photo has once: crop, lens, spots, bends. Pure |
| `src/lib/edits/edit-commands.ts` | everything that can be done to edits, as data       |
| `src/lib/edits/preset-step.ts`   | the preset of a photo, as one of its steps. Pure    |
| `src/lib/presets/presets.ts`     | the presets of Fade, and those that are saved       |
| `src/lib/presets/preset-list.ts` | their order, favorites, groups and filters. Pure    |
| `src/lib/presets/look-of-photo.ts` | what a preset of a photo would hold. Pure         |
| `src/lib/presets/people-look.ts` | what a preset keeps of people who were retouched. Pure |
| `src/lib/presets/preset-picture-atoms.ts` | the open photo with each preset            |
| `src/lib/edits/edits-atoms.ts`   | the edits on screen, changed by `editActionAtom`    |
| `src/lib/edits/edits-store.ts`   | saving and loading edits                            |
| `src/lib/edits/other-windows.ts` | telling the other windows what this one opened and saved |
| `src/lib/edits/sidecar-edits.ts` | edits in the notes of the TIFF beside a photo. Pure |
| `src/lib/edits/sidecar-atoms.ts` | drawing those TIFFs as one edits, and reading them  |
| `src/lib/photos/change-file.ts`  | changing a few bytes of a file, and checking it     |
| `src/lib/photos/write-access.ts` | asking whether Fade may write in a folder           |
| `src/lib/edits/edit-session.ts`  | saving the draft, and making a version of it in time |
| `src/lib/edits/together.ts`      | which commands suit other photos, and running them there. Pure |
| `src/lib/edits/together-atoms.ts` | changing the chosen photos, and undoing that as one |
| `src/lib/photos/chosen-atoms.ts`  | choosing several photos                             |
| `src/lib/photos/photo-atoms.ts`   | file, EXIF, thumbnail and drawing of a photo        |
| `src/lib/photos/viewport-atoms.ts` | how much room there is for the photo, and so how large it is drawn |
| `src/lib/photos/edited-thumbnail-atoms.ts` | small pictures of photos with their edits  |
| `src/lib/photos/file-trouble.ts`  | what is wrong with a photo, and the words for it    |
| `src/lib/pull/pull.ts`           | what a drag on the photo does to curves and wheels. Pure |
| `src/lib/pull/pull-atoms.ts`     | the press on the photo that changes a color now     |
| `src/lib/photos/drawing.ts`       | whether a photo is still being drawn, for its ring. Pure |
| `src/lib/photos/nearby-atoms.ts`  | which photos are near the screen, and load first    |
| `src/lib/photos/turns.ts`         | a few pieces of work at once, the nearest first     |
| `src/lib/photos/step-preview-atoms.ts` | the photo at each step and in each version    |
| `src/lib/edits/step-atoms.ts`    | splitting, moving and removing the chosen step      |
| `src/lib/workspace/workspaces.ts`    | the workspaces, their addresses, and which modules are where |
| `src/lib/plugins/plugins.ts`       | the rendering modules there are, in the order they run |
| `src/lib/plugins/plugin-atoms.ts`  | what plugins add: the photo engine, and the modules, places, panels, tools, viewers and drives there are |
| `src/lib/plugins/switch-atoms.ts`  | switching plugins, and what a photo is shown without |
| `src/lib/effects/own-effects.ts` | an effect that someone added, and reading it back. Pure |
| `src/lib/effects/own-effect-atoms.ts` | the added effects, and their modules |
| `src/lib/effects/write-effects.ts` | adding, writing and deleting effects |
| `src/lib/effects/try-effect.ts` | making an effect, and whether it draws |
| `src/lib/effects/picture-effects.ts` | effects that are made of a picture, without code |
| `src/lib/effects/picture-source.ts` | the picture and the blend in the code of one. Pure |
| `src/lib/effects/read-picture.ts` | a small picture of a file, and what fits it most often |
| `src/lib/effects/bring-pictures.ts` | the pictures of an effect, from the device or the server |
| `src/lib/plugins/modules.ts` | every module as one list, on, off or to add, and finding some. Pure |
| `src/lib/plugins/tool-looks.ts` | the tags of the rendering modules, and what shows best what each does |
| `src/lib/plugins/marketplace.ts` | what the marketplace has, and what has an update. Pure |
| `src/lib/plugins/off-atoms.ts` | what someone switched off, what is off at first, and what an admin stopped |
| `src/lib/plugins/tried.ts` | a photo with one module and nothing else. Pure |
| `src/lib/plugins/tried-atoms.ts` | its picture, and the photo that it is shown on |
| `src/lib/effects/slow-effects.ts` | switching off what takes too long to draw |
| `src/lib/projects/projects.ts`      | what a project is: photos, sources, names. Pure     |
| `src/lib/projects/project-place.ts` | the photos of a project as one `Place`              |
| `src/lib/projects/projects-store.ts` | saving projects, and the pictures on their cards   |
| `src/lib/projects/project-atoms.ts` | making, opening, changing and deleting projects     |
| `src/lib/database.ts`      | IndexedDB, for what is not text                     |
| `src/lib/projects/place.ts`         | where the open photos are, and adding copies        |
| `src/lib/photos/fs.ts`            | the pickers, and listing and grouping the files     |
| `src/lib/address.ts`                | what an address of Fade may say, checked            |
| `src/lib/following.ts`              | keeping the address and the screen the same. Pure   |
| `src/lib/projects/folder-store.ts`  | what was open last, and asking to read it again     |
| `src/lib/export/export-atoms.ts` | which photos are exported, and how far that is      |
| `src/lib/export/exporters.ts` | what an export format is, and those that Fade writes. Pure |
| `src/lib/export/file-name.ts` | what an exported file is called, by a pattern. Pure |
| `src/lib/export/export-each.ts`  | one photo after the other, and which failed. Pure   |
| `src/lib/failures.ts` | the words for each thing that can fail. One without words does not compile |
| `src/hooks/useWhy.ts` | why something failed, in the language of the reader. Mistakes of ours are logged |
| `src/lib/attempt.ts` | browser storage that may be full or blocked, where Fade goes on without |
| `src/lib/transfert/make-link.ts` | putting the chosen photos behind a link             |
| `src/lib/transfert/making.ts`    | where someone is on the way to a link. Pure         |
| `src/lib/transfert/server.ts`    | what Fade's server asks Transfert for that          |
| `src/lib/export/files-to-send.ts` | the chosen photos, drawn when they are asked for   |
| `src/lib/sorties/send-photos.ts` | sending them to everyone on a sortie                |
| `src/lib/sorties/server.ts`      | what Fade's server asks Sorties for that            |
| `src/lib/export/exporting.ts`    | drawing a photo, and marking the version that went out |
| `src/lib/edits/kept-looks.ts`    | pinning a look that was kept elsewhere. Pure        |
| `src/lib/projects/old-releases-atoms.ts` | turning the releases of before into pinned versions |
| `src/lib/export/draw-photo.ts`   | a photo with its edits as a file, on screen or not  |
| `src/lib/watermark/watermark.ts` | what was chosen for the watermark, and what exports get of it. Pure |
| `src/lib/watermark/watermark-atoms.ts` | keeping that choice, and the watermark over the photo on screen |
| `src/lib/watermark/logo.ts` | a chosen picture as a logo that is small enough to keep |
| `src/lib/watermark/draw-marked.ts` | a photo as a file, with the watermark on it |
| `src/lib/box/box-files.ts`       | which photos came to a box, went, or are to be sent. Pure |
| `src/lib/box/box-ratings.ts`     | putting two ratings together by the last one agreed on |
| `src/lib/box/box-sidecars.ts`    | the edits and rating of one photo in its box        |
| `src/lib/box/draw-for-box.ts`    | its small picture there                             |
| `src/lib/box/box-round.ts`       | one round of sync. Pure but for what it is given    |
| `src/lib/box/box-atoms.ts`       | when to sync, turning it on, and inviting           |
| `src/lib/box/box-message.ts`     | the words for what sync does and can't do           |
| `src/lib/kept/kept-file.ts` | an added module as a file in Boites, and reading it back. Pure |
| `src/lib/kept/kept-verdict.ts` | who changed or deleted a module, and what to do. Pure |
| `src/lib/kept/kept-round.ts` | one round between this device and Boites. Pure but for the files |
| `src/lib/kept/kept-agreed.ts` | which modules are synced, by person, and what both sides had last |
| `src/lib/kept/kept-here.ts` | the added modules of this device, and doing there what a round says |
| `src/lib/kept/kept-atoms.ts` | when to compare them, turning sync on, and what there is to choose |
| `src/lib/plugins/new-step.ts` | a step that was asked for on the page of a module |
| `src/lib/drive/drive-export.ts`  | saving an export in the drive                       |
| `src/lib/drive/drive-atoms.ts`   | which drive is connected, and connecting it         |
| `src/lib/masks/color-picks.ts`   | the colors under the pointer, for a color range     |
| `src/lib/masks/shapes.ts`        | the shape of a gradient, and pulling at it          |
| `src/lib/people/people-atoms.ts` | who is in a photo, and telling the engine           |
| `src/lib/photos/framing-atoms.ts` | how the photo on screen is cut, turned and bent    |
| `src/lib/backdrops/picture-atoms.ts` | keeping a photo of a backdrop, and loading it to draw with |
| `src/lib/retouch/bystanders.ts` | strokes over the people in the background |
| `src/lib/retouch/removal-atoms.ts` | removing an object, and covering it with what is around |
| `src/lib/fill/fill-atoms.ts` | filling a painted part with what a model makes |
| `src/lib/policy.ts` | the times, sizes and limits that Fade decides, each with its variable |
| `src/lib/fill/region.ts` | which part of the photo that is. Pure |
| `src/lib/fill/pictures.ts` | the pictures that are sent, and the one that comes back |
| `src/lib/reshape/reshape.ts`     | strokes that bend a photo, as data. Pure            |
| `src/lib/reshape/reshape-atoms.ts` | bending the photo on screen while a stroke is made |
| `src/lib/retouch/blemish-atoms.ts` | finding blemishes, and covering them as spots     |
| `src/lib/shoot/sharpness.ts`     | how sharp a photo is, by its edges. Pure            |
| `src/lib/shoot/eyes.ts`          | how far eyes are open, by their outlines. Pure      |
| `src/lib/shoot/likeness.ts`      | which photos show nearly the same. Pure             |
| `src/lib/shoot/shoot.ts`         | the kinds that a shoot is sorted into. Pure         |
| `src/lib/shoot/quality.ts`       | how good a photo is, from what was measured. Pure   |
| `src/lib/shoot/suggest.ts`       | suggested stars, and what to edit first. Pure       |
| `src/lib/scenes/scenes.ts`       | where one scene of a shoot ends, and the next starts. Pure |
| `src/lib/scenes/scene-atoms.ts`  | the scenes of the open photos, and changing them    |
| `src/lib/scenes/grid-rows.ts`    | the rows of the grid, of photos and of headings. Pure |
| `src/lib/scenes/series.ts` | which photos of several scenes are to look like which. Pure |
| `src/lib/crop/tilt.ts` | how far a photo leans, by its long lines. Pure |
| `src/lib/crop/frame-people.ts` | the frame around the people in a photo. Pure |
| `src/lib/crop/autocrop.ts` | the crop that suits what was found in a photo. Pure |
| `src/lib/crop/autocrop-atoms.ts` | framing or levelling all chosen photos |
| `src/lib/crop/framing-atoms.ts` | the framing and the shape of the crop on screen |
| `src/lib/crop/hold-crop.ts` | puts the frame on the photo |
| `src/lib/crop/stored-crop-atoms.ts` | how each photo is cropped, on screen or not |
| `src/lib/crop/cropped-picture.ts` | crops a small picture for a list |
| `src/lib/shoot/findings-atoms.ts` | what was found in the photos of a place            |
| `src/lib/ratings/ratings.ts`     | stars and marks. Pure                               |
| `src/lib/ratings/found.ts`       | the stars and marks that other apps wrote in files  |
| `src/lib/ratings/write-files.ts` | writing ratings into JPEGs and beside RAW files     |
| `src/lib/ratings/writing-atoms.ts` | which ratings wait to be written, and asking      |
| `src/lib/details/changes.ts`     | what a change does to what each photo says. Pure    |
| `src/lib/details/place-text.ts`  | reads places as people write them. Pure             |
| `src/lib/details/fields.ts`      | what can be typed about a photo. Pure               |
| `src/lib/details/write-details.ts` | writing it into JPEGs, and beside all others      |
| `src/lib/details/details-atoms.ts` | what the photo on screen says, and changing it    |
| `src/lib/library/filter.ts`      | which photos a filter shows. Pure                   |
| `src/lib/library/shown-atoms.ts` | the photos that are shown, and their order          |
| `src/lib/shoot/shoot-atoms.ts`   | looking at each photo once                          |
| `src/lib/shoot/match.ts`         | which sliders make a photo, or its backdrop, look like another. Pure |
| `src/hooks/edits/useLikeOneMenu.ts` | what makes the chosen photos look like one of them, in the menu of their bar |
| `src/routes/api/models/$id.ts`   | hands on the models that finding people needs       |
| `src/lib/drive/drives.ts`        | what a drive is, and those that Fade comes with     |
| `src/lib/devices/shared-folders.ts` | the folders that other devices may look into, as one place |
| `src/platform.ts`                | all that Fade has from Cloudflare, but the class of that object |
| `src/lib/devices/device-room.ts` | the Durable Object where the devices of a person find each other |
| `src/lib/devices/device-drive.ts` | another device, as a drive that one can only look at |
| `src/lib/devices/device-atoms.ts` | letting other devices in, and which are open now |
| `packages/foundation/src/boites/access.ts` | the token that lets this page reach Boites          |
| `packages/foundation/src/access/permission.ts` | the window where someone allows something in another app |
| `src/lib/boites/project-access.ts` | the same for the files of a project            |
| `packages/foundation/src/boites/renewed.ts` | keeps such a token until it is old                  |
| `packages/foundation/src/boites/server.ts` | how Fade's server gives that token                  |
| `src/lib/edits/edits-merge.ts`   | putting together the edits of two devices. Pure     |
| `src/lib/assistant/assistant.ts`     | what an assistant is answered                       |
| `src/lib/assistant/assistant-tools.ts` | what a tool for assistants is, and the list that plugins add them to |
| `src/lib/assistant/module-tools.ts` | the tool that each module has, made from its sliders |
| `src/lib/assistant/ability-atoms.ts` | all that an assistant can ask for now            |
| `src/lib/assistant/assistant-edits.ts` | how an assistant's edits are made and refused     |
| `src/lib/assistant/assistant-export-atoms.ts` | asking the user before it saves files     |
| `src/lib/assistant/assistant-runs.ts` | which versions "Undo Claude's edits" takes back    |
| `src/lib/edits/change-edits.ts`  | changing a photo that may not be on screen          |
| `src/lib/ask/ask-atoms.ts` | the chat: asking in words, stopping it, and beginning anew |
| `src/lib/ask/undo-atoms.ts` | taking back all that one answer did |
| `src/lib/ask/conversation-atom.ts` | the conversation with who answers, and its tools |
| `src/lib/ask/ask-work.ts` | what an ask works on: the versions that the model knows, and what it changed |
| `src/lib/ask/looking.ts` | asking whether a provider may see the photos |
| `src/lib/ask/own-skills.ts` | the skills that Fade comes with, from `src/skills` |
| `src/lib/ask/skills.ts` | the skills that people add: reading, naming and keeping them |
| `src/lib/ask/make-tools.ts` | the tools that make an effect or a skill, and offer it |
| `src/lib/ask/offers.ts` | what the assistant made, until the person decides |
| `src/lib/ask/offer-atoms.ts` | keeping that, or not. Only the page calls it |
| `src/lib/ask/skill-atoms.ts` | what the settings change of skills |
| `src/lib/ask/companion.ts` | finding the program with Codex, and starting it |
| `src/lib/watch/watch.ts` | hearing of changes in a folder, and which files are whole |
| `src/lib/watch/watch-atoms.ts` | taking in the photos that are saved in the folders of a project |
| `src/lib/watch/like-last-atoms.ts` | giving a new photo the edits of the one before it |
| `src/lib/camera/camera-atoms.ts` | listening to the camera of this computer, and keeping its photos |
| `src/lib/camera/arrival.ts` | putting one photo in the open project, and on screen |
| `src/lib/camera/camera.ts` | how it can be with the camera |
| `src/lib/ask/can-reach.ts` | whether the browser keeps Fade away from this computer |
| `src/lib/ask/companion-words.ts` | what to say of that program, by how it is |
| `src/lib/ask/makers.ts` | the providers and assistants, and who gets what they are told |
| `src/lib/ask/added-pictures.ts` | making small copies of the images that people add |
| `src/lib/ask/adding-atoms.ts` | the images that go with the next ask |
| `src/lib/ask/tool-words.ts` | what a model at a provider is told of Fade's tools |
| `src/lib/ask/step-input.ts` | what a tool was given, as far as the chat tells of it |
| `src/lib/ask/answerer.ts` | who answers, as data |
| `src/lib/ask/answering.ts` | what a module that can answer is, and the list that plugins add them to |
| `src/lib/ask/own-answering.ts` | those that Fade comes with: the browser, each provider, and the computer |
| `src/lib/ask/ask-model.ts` | who answers: the chosen model, of the browser or a provider |
| `src/lib/ask/open-model.ts` | what a conversation needs of who answers, and how it ended |
| `src/lib/live/live-modules.ts` | modules with a panel: kept in this browser, with what each is allowed |
| `src/lib/live/live-run.ts` | runs one while it is on, and puts its questions in its panel |
| `src/lib/live/live-shown.ts` | what there is to see of one: its panel, and why it stopped |
| `src/lib/live/live-acts.ts` | what the person does with one: its controls, and what it may do |
| `src/lib/live/live-primitives.ts` | what Fade does for one, once that is allowed |
| `src/lib/live/live-trial.ts` | starts one once before it is added, with nothing of the person |
| `src/lib/live/live-tools.ts` | makes the tools of one into tools for assistants |
| `src/lib/live/live-asking.ts` | what one asks while an assistant waits for it, and where that is shown |
| `src/lib/live/live-panels.ts` | gives each a panel among those of Fade |
| `src/lib/live/capability-words.ts` | the words for what one may do |
| `src/lib/making/making-atoms.ts` | changing an effect by asking, and stopping that |
| `src/lib/making/change-tool.ts` | the tool that takes the new code of an effect, and tries it |
| `src/lib/making/making-words.ts` | what the model is told of the effect, and of its mistakes |
| `src/lib/making/drafts.ts` | the versions that nobody kept yet. Pure |
| `src/lib/making/credit.ts` | which effect another one was made from, as a line of its code. Pure |
| `src/lib/ask/ask-tools.ts` | the tools that the model gets, and what it may learn of the photos |
| `src/lib/ask/ask-words.ts` | what the model is told of the photo, and which modules it may use |
| `src/lib/ask/accounts.ts` | the providers that one is signed in at, and the model chosen |
| `src/lib/ask/access-store.ts` | what a sign-in gave, encrypted on the device |
| `src/lib/ask/sign-in.ts` | signing in at a provider, in a window of its own |
| `src/lib/ask/sign-in-problem.ts` | what to say when a sign-in failed |
| `src/lib/ask/chat.ts` | what the page shows of the chat, event by event |
| `src/lib/assistant/assistant-atoms.ts` | connecting to the assistant's program             |
| `src/lib/compatibility/checks.ts` | tries each feature in this browser, as Fade uses it |
| `src/lib/compatibility/browsers.spec.ts` | compares [the table of browsers](./browsers.md) with MDN's data |
| `src/lib/troubleshooting/record.ts` | what Fade notes about itself, as data. Pure |
| `src/lib/troubleshooting/doings.ts` | what Fade tells of itself, for the plugins that ask for it |
| `src/lib/troubleshooting/troubleshooting-plugin.ts` | the module that listens to it, off at first |
| `src/lib/troubleshooting/recorder.ts` | keeping that for a tab, also over a reload |
| `src/lib/troubleshooting/watch.ts` | telling each request to a worker, and what is logged as an error |
| `src/lib/troubleshooting/watch-page.ts` | telling errors nobody caught, and noting how smooth a drag is |
| `src/lib/troubleshooting/signs.ts` | what is wrong, from those notes, and what helps. A new `logError` text needs a kind there. Pure |
| `src/lib/troubleshooting/graphs.ts` | the shapes of the graphs, from those notes. Pure |
| `src/lib/troubleshooting/report.ts` | the report to copy, and what it leaves out. Pure |
| `src/lib/auth.ts`          | signing in on the server, with Better Auth          |
| `src/lib/market/market-store.ts` | what people share, in the database: listing, opening a link, reviewing and stopping |
| `src/lib/market/send-version.ts` | sending a module or its next version, for a link or for the marketplace |
| `src/lib/market/sent.ts` | whether what was sent has a link, and for whom the next version is. Pure |
| `src/lib/market/settings-faults.ts` | what keeps a preset from working for everyone. Pure |
| `src/lib/market/market-atoms.ts` | what the server says of shared modules, and the copy on the device |
| `src/lib/market/sendable.ts` | what someone made and can share. Pure |
| `src/lib/market/checks.ts` | what is checked before a module is sent or accepted. Pure |
| `src/lib/market/changed-lines.ts` | what one version has that the last one has not. Pure |
| `src/lib/market/admins.ts` | asks Accounts whether someone is an admin |
| `src/lib/sharing/shared-projects.ts` | shared projects in the database, and who may do what |
| `src/lib/sharing/ask-server.ts` | what a page asks about projects, with the reasons of a refusal |
| `src/lib/projects/project-entries.ts` | the projects of the device and of the server as one list. Pure |
| `src/lib/project-files/server.ts` | lets the people of a project reach its files in Boites |
| `src/lib/projects/linked-atoms.ts` | taking in the photos behind a link of Transfert |
| `src/lib/sharing/invitations.ts` | inviting people by their address, and their answers |
| `src/rpc/contract.ts`      | what the pages of Fade ask its server                |
| `src/schema.ts`            | the tables of its database                          |
| `src/workers/images.worker.ts` | the worker, which serves `packages/images`      |
| `src/workers/filler.worker.ts` | another, which finds what covers a removed object |
| `src/workers/people.worker.ts` | another, which serves `packages/people`         |
| `src/workers/photo-reader.worker.ts` | another, for thumbnails and the camera's data |
| `src/workers/picture-encoder.worker.ts` | another, which `images.worker.ts` starts to write AVIF and JPEG XL |
| `src/workers/shoot-judge.worker.ts` | another, which checks and sorts a shoot |
| `src/workers/spot-finder.worker.ts` | another, which finds blemishes, lint and people in the background |
| `src/lib/workspace/tools.ts` | what a tool is, the list that plugins add them to, and which are shown now |
| `src/lib/shortcuts/shortcuts.ts` | every shortcut and its own keys, for TanStack Hotkeys |
| `src/lib/shortcuts/saved-shortcuts.ts` | the shortcuts that were changed, read and saved |
| `src/lib/shortcuts/keymaps/` | the keys of other apps, a file for each |
| `src/lib/shortcuts/keymaps.ts` | reads those files, and settles who gets keys that two want. Pure |
| `src/lib/shortcuts/keymap-atoms.ts` | the keymap that is on, and the shortcuts as they are with it |
| `src/hooks/shortcuts/useShortcut.ts` | changing one shortcut, and what happens to keys that are taken |
| `src/hooks/shortcuts/useKeyTip.ts` | the keys of a shortcut, for the bubble of its button |
| `src/lib/settings-sections.ts` | what a section of the settings is, and the list that plugins add them to |
| `src/lib/own-settings-sections.tsx` | the sections that Fade comes with |
| `src/lib/workspace/own-tools.tsx` | the tools that Fade comes with |
| `src/lib/workspace/joined-tools.ts` | which modules are one tool, in which group and in which order. Pure |
| `src/lib/workspace/module-tools.ts` | the tools of the modules that are on. Pure |
| `src/lib/workspace/group-frame-tool.ts` | what is in hand once a group is open |
| `src/lib/workspace/info-tools.ts` | what the panel Info holds. Pure |
| `src/lib/workspace/places.ts` | what a place is, and the list that plugins add them to |
| `src/lib/workspace/middle-address.ts` | whether all photos show or one, by the address. Pure |
| `src/lib/workspace/layout-switch.ts` | stepping through the layouts with a held key. Pure |
| `src/lib/workspace/stored-grid.ts`   | the grid of the panels as Fade stores it, today and before. Pure |
| `src/lib/workspace/panel-atoms.ts`   | what a panel is, and the list that plugins add them to |
| `src/lib/workspace/layout-atoms.ts`  | the grid of each place, every way to change it, and the ones saved under a name |
| `src/components/workspace/PanelArea.tsx` | the panels in [the tiles of the design system](../../design/components/tiles.md) |
| `src/lib/workspace/ready-layouts.ts` | the layouts that Fade offers in each place, and how much room each needs |
| `src/lib/workspace/own-panels.tsx`        | the panels that Fade comes with                |
| `src/lib/photos/engines.ts` | what a photo engine is, the list that plugins add them to, and the one that Fade comes with |
| `src/lib/photos/photo-engine.ts` | what runs the photo engine, and what reads photos |
| `src/lib/photos/viewer-atoms.ts`     | what a viewer is, and the list that plugins add them to |
| `src/lib/photos/own-viewers.tsx` | what Fade shows each kind of file with          |
| `src/lib/scopes/scopes.ts`        | the pictures of the scopes, and where a color is on them. Pure |
| `src/lib/guide/guide-pages.ts`   | where the guide tells of each tool, panel and module, for its **?**. Pure |
| `src/lib/guide/module-guide.ts`  | what the guide says of a module that someone else made. Pure |
| `src/hooks/workspace/useSearchEntries.ts` | what the search finds in the editor. The search itself is in [`foundation`](../../../../../packages/foundation/README.md#the-search) |
| `src/lib/pointing/marks.ts` | the attributes that mark where a found thing is on the page |
| `src/i18n/messages.ts`     | every word of Fade, in each language                |
| `src/i18n/module-messages.ts` | the names of the rendering modules and sliders   |
| `src/i18n/explain-messages.ts` | what each module of Fade is for, on its page |
| `src/i18n/edit-words.ts`   | saved steps and versions, in the reader's language  |
| `src/components/`          | a folder per subject, as in `lib` and `hooks`                          |
| `tests/e2e/`                     | Playwright tests and their photos                   |
| `tests/pictures/`                | takes the pictures of the guide                     |

## Browser storage

| Key                      | Where          | Holds                              |
| ------------------------ | -------------- | ---------------------------------- |
| `fade-projects`          | IndexedDB      | projects, and the pictures on their cards |
| `fade-effects` | IndexedDB | the code of added effects, and their shaders |
| `fade-pictures`          | IndexedDB      | photos that edits put behind people, and the logo of the watermark |
| `fade-releases`          | IndexedDB      | releases of before, until their photos have them   |
| `fade-edits`             | IndexedDB      | versions and forks of each photo, for each project |
| `fade-edits:<photo>`     | `localStorage` | an edit on its way to IndexedDB    |
| `fade-ratings`           | IndexedDB      | stars and marks that are not in the files yet      |
| `fade-rating:<photo>`    | `localStorage` | a rating on its way to IndexedDB   |
| `fade-shoot`             | IndexedDB      | what sorting found in each photo                   |
| `fade-folder`            | IndexedDB      | what was open last                                 |
| `photos`                 | private file storage | copies of photos that were chosen one by one. In IndexedDB in a private window of Firefox |
| `drive`                  | private file storage | downloaded photos of the drive |
| `models`                 | Cache storage  | the models that find people        |
| `fade-drive-kind`        | `localStorage` | which drive is connected           |
| `fade-modules-kept` | `localStorage` | which added modules are synced, and what this device and Boites had last, by person |
| `fade-drive-owner-boites` | `localStorage` | whose files wait for Boites       |
| `fade-device`            | `localStorage` | an id that this browser gave itself |
| `fade-photo`             | `localStorage` | the name of the selected photo     |
| `fade-drawing-effects` | `sessionStorage` | the added effects that are being drawn, to know which one ended a tab |
| `fade-troubles` | `sessionStorage` | the last errors, for troubleshooting |
| `fade-running` | `sessionStorage` | what the workers are doing, to know that a tab ended in the middle of it |
| `fade-settings`        | `localStorage`       | where the panels are, the layouts saved under a name, which sections are open, which plugins are off, which of them were too slow, which keymap is on, and the order of the photos |
| `fade-keymaps`           | `localStorage` | shortcuts that someone changed by hand |
| `fade-presets`           | `localStorage` | your presets                       |
| `fade-export`            | `localStorage` | the last export options            |
| `fade-export-name`       | `localStorage` | how exported files are named       |
| `fade-watermark`         | `localStorage` | the watermark that exports get     |
| `studio-assistant-reach` | `localStorage` | whether assistants are waited for, and programs on this computer too |
| `studio-assistant-edits` | `sessionStorage` | whether an assistant may edit, in this tab |
