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
| `layerGoogle({ token })` | someone's Google Drive | yes | no | no |

`layerDrive` is in `@shikanime-studio/vfs/drive`, with the contract that
Transfert answers to. `layerGoogle` is in `@shikanime-studio/vfs/google`.
Dropbox and OneDrive are to come.

`vfs.abilities` holds the last three columns. Guarded means that two writes at
the same instant can't both win: elsewhere, `over` catches a change that was
made before the write, and not one made during it.

`makeCached(far, near)` keeps a copy in one place of each file that was read
whole from another, so that a drive is not asked for it twice. `within(place,
folder)` is one folder of a place, as a place of its own.

## What holds everywhere

- An id says nothing by itself. Keep it, and give it back to the same place.
- A write is all or nothing. Contents that fail, or are not as long as
  announced, leave the place as it was.
- `replace` with `over` refuses, with `Changed`, when the file has another
  revision by now.
- A name is unique in its folder, and only names that every system can keep are
  taken.
- Every failure is a typed error of `errors.ts`.

`laws-fixture.ts` checks this over generated files and actions.

## Adding a place

Write a `Backend` (`src/vfs.ts`), pass it to `Vfs.from`, and give it to
`describeLaws` in its spec. Names and sizes are checked before a backend is
asked. Leave `file` out unless the place can hand out a file without reading it.

## With the photo engine

`packages/images` reads photos as a `File`, which is what `vfs.file` gives. A
folder gives it by reference, so nothing is read before the decoder asks.
Editing bytes in place stays in `packages/images`, on its private working copy:
no drive, and no picked folder, can change part of a file.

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

`google-fixture` answers like Google does, for tests. The layer was not tried
against the real one yet.

## Limits

- A browser may empty its own storage, so that is a place for a copy. Safari
  does so after seven days of use without a visit to the site.
- Moving and renaming are not there yet.
