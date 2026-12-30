/**
 * The `ref` of what appears below the button that was pressed, such as why it
 * did not work. It stands there so that the button keeps its place, which may be
 * the foot of the screen. The page then goes just as far as it takes to read it.
 */
export function intoView(element: Element | null) {
  element?.scrollIntoView({ block: "nearest" });
}
