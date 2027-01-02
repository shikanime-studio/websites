---
position: 24
---

# Graph

Steps from left to right, with a wire from each to the next. A step can split in
branches that come together again. People move the graph by dragging it, and a
step by staying on it before they drag.

```example
StudioGraph
```

## When to use it

- For what is done one step after the other, where the order can change. Fade
  shows the edits of a photo with it.
- Not for steps that are only read: a [path](./path.md) or a list says as much.
- Not for things that link to each other in any way. Each step here has one
  before it, but for where branches come together.

## Options

```props
StudioGraph
```

## Set it up

1. Import the styles after those of the design system:

   ```css
   @import "@shikanime-studio/design/styles.css";
   @import "@shikanime-studio/design/graph.css";
   ```

2. Give each step and each branch an `id`. A step that splits has `branches`,
   and is drawn where they come together. The rest of a step is yours.

3. Say with `metrics` how large all is drawn at least. A step should be 44
   pixels high where fingers press it. One whose words need more room grows
   wider, and the rest moves on. Keep words on one line with `nowrap`, and
   limit the width of a name that people give.

4. Draw a step in `renderNode`. It is asked for the start, for each step, and for
   each branch without a step. Wrap a large one in `memo`: the graph is drawn
   anew for each move of a pointer.

5. Take `onMove`, which says what the step follows now. `moveStep` does that
   to a graph that has nothing but its ids.

## Good to know

- `placesIn`, `placeBefore` and `placeBeside` in
  `@shikanime-studio/design/graph/places` tell what a step can follow. Dragging
  needs a pointer, so offer "Earlier" and "Later" in a menu with `placeBeside`.
- A graph that fits is in the middle. Of a longer one, the chosen step is, or the
  one that was just added. Once someone moved it, it stays where it is until a
  step is chosen that is out of sight.
- A finger that stays on a step and lifts there asks for its menu, as a right
  click does. Put a `StudioContextMenu` around it with `renderMenu`.
- `NodeAttribute` marks each step in the page with its id.
- The tests hold the drawing to this, for any graph: no step lies over another,
  each wire goes from one to the next, and each place for a step is its own.
