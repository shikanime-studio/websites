# @shikanime-studio/vfs

Files, wherever they are. An app asks for a list, a part of a file or a new
file, and does not know whether it is in a folder on the computer, in the
browser's own storage, or in a drive.

```ts
const program = Effect.gen(function* () {
  const vfs = yield* Vfs;
  const entries = yield* vfs.list(vfs.root);
  const file = yield* vfs.file(entries[0].id); // NotFound, Denied, Unavailable
  yield* vfs.create({
    folder: vfs.root,
    name: "DSC1.jpg",
    ...contentsOf(blob),
  });
});

program.pipe(Effect.provide(layerDirectory(handle))); // or any other place
```

## Places

| Layer | Where | Shared | Offline | Guarded |
| --- | --- | --- | --- | --- |
| `layerDirectory(handle)` | a folder that the user picked | no | yes | no |
| `layerPrivate(name)` | the browser's own storage for the site | no | yes | no |
| `layerMemory` | the page, for tests | no | yes | yes |
| `layerDrive({ url })` | the studio's drive in Transfert, for who is signed in | yes | no | yes |
| `Files.layer({ site, token })` | a box in Boites, for an app that someone allowed | yes | no | yes |
| `layerGoogle({ token })` | someone's Google Drive | yes | no | no |
| `openDevice(dial)` | another device of the person, to look at only | yes | no | yes |

`Files.layer` is in [`@shikanime-studio/boites-sdk/files`](../boites-sdk), and
`layerDrive` is in `@shikanime-studio/vfs/drive`, with the contract that
Transfert answers to. `layerGoogle` is in `@shikanime-studio/vfs/google`, and
`openDevice` in `@shikanime-studio/vfs/device`.

`vfs.abilities` holds the last three columns. Guarded means that two writes at
the same instant can't both win: elsewhere, `over` catches a change that was
made before the write, and not one made during it.

`within(place, folder)` is one folder of a place, as a place of its own.

## Tiers

A drive is slow, and not always there. In front of it go places that are faster,
and an app reads and writes all of them as one `Vfs`:

```ts
const tiers = yield* makeTiers([
  memoryTier(128 * MiB),
  privateTier("drive", 4096 * MiB),
]);
const cached = makeCached(makeRemembered(drive, lists), tiers);
const { vfs, send, waiting } = makeOutbox(cached, outbox);
```

| Part | What it does |
| --- | --- |
| `makeTiers(tiers)` | copies by name, looked for in the fastest place first |
| `makeCached(far, tiers)` | reads files from their copies, and downloads each content once |
| `makeRemembered(far, near)` | lists folders as they were last seen, while `far` is unavailable |
| `makeOutbox(far, near)` | keeps new files in `near` at once, and takes them to `far` with `send` |
| `openNear({ far, name, tiers })` | all of them for one drive, in the browser's own storage |
| `onlyFor(owner, whose, outbox)` | sends only while the far place is still of `owner` |

Reading:

- What no tier has is fetched into the slowest one, which has the most room. It
  goes up to a faster one when it is asked for again, and takes no more than an
  eighth of it.
- A tier that is full lets go of what was not asked for longest, but never of a
  file that this page was given. It may then hold more than its room until the
  next visit.
- `tiers.get(name, contents)` also keeps what is not a file of a place, such as
  a preview. A name stands for one content for ever, so put its revision in it.
- A tier that fails, or is not there, is left out.

Writing:

- A new file has its place in the list at once, and keeps its id when it has
  arrived. Nothing leaves `near` before `far` has it.
- Nothing in `far` is written over. A name that someone else took by then gets a
  number, and a file whose folder is gone goes to the top.
- Replacing or removing what `far` already has does not wait, and fails without
  a network: later, it could undo what another device did since. An app that can
  merge, as Fade does with edits, asks the drive itself.
- Without room nearby, a new file goes straight to `far`.
- `send` does not run by itself. The app says when, and `browserTurn` keeps two
  tabs from doing it at once.
- The name under which a file is sent is written down first. When the answer is
  lost, the next try looks there before it sends anything again.
- When the answer to an upload is lost, and the file is changed or removed here
  before the next try, `far` can keep the earlier contents as a file of its own.

## What holds everywhere

- An id says nothing by itself. Keep it, and give it back to the same place.
- A write is all or nothing. Contents that fail, or are not as long as
  announced, leave the place as it was.
- `replace` with `over` refuses, with `Changed`, when the file has another
  revision by now.
- `patch` changes a part of a file, and only over a revision that is still the
  latest.
- A name is unique in its folder, and only names that every system can keep are
  taken.
- Every failure is a typed error of `errors.ts`.

`testings/laws.ts` checks this over generated files and actions.

## Adding a place

Write a `Backend` (`src/vfs.ts`), pass it to `Vfs.from`, and give it to
`describeLaws` in its spec. Names and sizes are checked before a backend is
asked. Leave `file` out unless the place can hand out a file without reading it.

`patch` is for a place that needs not be given the whole file for a small change.
A folder has the browser copy the rest from file to file. Without it, `Vfs.from`
reads the file and gives it to `replace` with the change in it, so a drive needs
nothing for it.

## With the photo engine

`packages/images` reads photos as a `File`, which is what `vfs.file` gives. A
folder gives it by reference, so nothing is read before the decoder asks.
Which bytes to change is up to `packages/images`, and `patch` writes them. In a
picked folder the browser makes a copy first and puts it in the file's place:
no page can change such a file where it is.

## Another device

`@shikanime-studio/vfs/device` lets one browser read a place of another one,
straight from it. A room on a server only brings them together.

| Part | Where it runs | What it does |
| --- | --- | --- |
| `keepDoor({ connect, place, onState })` | the device that has the files | waits at the room, and lets who rings read `place` |
| `layerRoom({ devices, socketOf })` | the server | tells who is there, and passes on an offer and its answer |
| `dialDevice(ring)` | the device that asks | connects by WebRTC, after `ring` took its offer across |
| `openDevice(dial)` | the device that asks | the other one as a `Vfs`, connected when it is needed |

- `roomCalls`, `doorCalls` and `deviceCalls` in `contract.ts` are all that is
  said, as Effect RPC. The room never learns what is in the files, or their
  names. Who may enter a room is for the app to say.
- A data channel takes small messages, and breaks when too much waits in it.
  `channel.ts` makes a socket of it, that cuts and waits.
- There is no relay, so some networks can't be crossed: `DeviceUnreachable`.

## Google Drive

`token` is an Effect that gives an access token for the scope `drive.file`. It
is run before each request, so it can renew the token. With that scope Google
shows an app only the files that the app made.

- Google keeps two files of one name. `create` looks for the name before and
  after, and of two devices at the same instant the first keeps it.
- An upload goes in parts of 8 MiB. One that breaks off goes on from the last
  byte that arrived.
- `remove` puts things in the bin, where Google keeps them for 30 days.
- Google documents are left out, since they have no bytes.

`makeGoogleContents({ token })` is for a server that keeps the names and the
rules itself, as Transfert does: it stores contents under an id that Google gave
before, and passes the bytes on without holding them.

`google-fixture` answers like Google does, for tests. The layer was not tried
against the real one yet.

## Limits

- A browser may empty its own storage, so that is a place for a copy. Safari
  does so after seven days of use without a visit to the site. A file that waits
  in an outbox is the only copy until it is sent: ask for
  `navigator.storage.persist()`.
- An outbox does not know whose drive it is for. Where someone else can sign in
  to the drive in the same browser, use `onlyFor`, and a name for each person.
- Moving and renaming are not there yet.
