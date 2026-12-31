import { EditAction } from "fade";

/**
 * Edit the first and the last photo of a row, such as a time-lapse. This moves
 * every slider of those between, step by step, from the one to the other.
 */
export default EditAction.make({
  id: "gradualEdits",
  label: "Gradual edits",
  icon: "blend",
  hint: "Edit the first and the last photo first. Those between get the steps from one to the other.",
  fewest: 3,
  run: ({ photos }) => {
    const last = photos.length - 1;
    const from = photos[0]?.settings ?? {};
    const to = photos[last]?.settings ?? {};
    return photos.map((_, place) => {
      if (place === 0 || place === last) return undefined;
      const way = place / last;
      return Object.fromEntries(
        Object.entries(from).map(([tool, sliders]) => [
          tool,
          Object.fromEntries(
            Object.entries(sliders).map(([slider, start]) => [
              slider,
              start + ((to[tool]?.[slider] ?? start) - start) * way,
            ]),
          ),
        ]),
      );
    });
  },
});
