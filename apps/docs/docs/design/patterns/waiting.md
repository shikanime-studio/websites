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

The rest of the page stays as it is. Nobody loses a page because one part of it
has no answer.

## What to use

| What reads it                                 | Use                     |
| --------------------------------------------- | ----------------------- |
| one atom                                      | `Loaded`                |
| components that suspend, with `useAtomSuspense` | `Part`, around them   |
| who is signed in, and then something of theirs | `SignedIn`, around it  |
| the route, before the page                    | nothing: the router does it |

These are in [`packages/foundation`](../../../../../packages/foundation/README.md).

```tsx
<Loaded
  atom={placesAtom}
  failed={(unread) => <NotLoaded {...unread} own={wordsFor(t)} />}
  waiting={<StudioContentLoading />}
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
- Lint refuses a `Suspense` with a `fallback`, and a `Skeleton` that nothing
  reads out.
