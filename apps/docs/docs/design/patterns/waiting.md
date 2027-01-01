---
position: 6
---

# Waiting

Every part of a page that has to be read goes through the same three states, and
looks the same in each of them in every app.

| State                    | What shows                                             |
| ------------------------ | ------------------------------------------------------ |
| it is being read         | its outline, or a ring: see [Loading](../components/loading.md) |
| it is there              | what was read                                          |
| it can't be read         | why, in words, and **Try again**, in the same place    |

A part shows **all at once**, once its pictures and the smaller parts in it are
there too:

| What                                           | Is waited for                  |
| ---------------------------------------------- | ------------------------------ |
| what the part reads                            | until it is there, or fails    |
| its pictures in sight, and smaller parts in it | 1 s, then they come after it   |
| a picture out of sight                         | never                          |

What is there within 0.2 s shows no outline first. One that showed stays for
0.3 s at least, so that it never flashes. `StudioWaits` changes these times for
a page. Fade's editor doesn't wait for pictures: a large shoot shows each photo
as soon as it is there, those on the screen first.

The rest of the page stays as it is. Nobody loses a page because one part of it
has no answer.

## What to use

| What reads it                                 | Use                     |
| --------------------------------------------- | ----------------------- |
| one atom                                      | `Loaded`                |
| components that suspend, with `useAtomSuspense` | `Part`, around them   |
| who is signed in, and then something of theirs | `SignedIn`, around it  |
| something else, that one knows to be there or not | `StudioTogether`, with `isRead` |
| the route, before the page                    | nothing: the router does it |

These are in [`packages/foundation`](../../../../../packages/foundation/README.md).

```tsx
<Loaded
  atom={placesAtom}
  failed={(unread) => <NotLoaded {...unread} own={wordsFor(t)} />}
  waiting={<StudioRowsLoading height={72} />}
>
  {(places) => <PlacesView places={places} />}
</Loaded>
```

## Rules

- The title stands outside, so that it never goes away.
- The outline is as tall as what takes its place, so that nothing moves.
- Something that failed always has a way on: **Try again**, or what it takes,
  such as a permission.
- While it is read again, the words stay and the button turns a ring.
- Lint refuses a `Suspense` with a `fallback`, a `Skeleton` of an app's own, and
  an outline that is not handed over as `waiting`.
