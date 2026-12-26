import * as stylex from "@stylexjs/stylex";

/** A button that names its row in a list, beside the row's icon buttons. */
export const rowStyles = stylex.create({
  name: { flex: "1", justifyContent: "flex-start", minWidth: 0 },
});
