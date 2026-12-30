/** Where a key means something else than it does for the photos. */
const Elsewhere =
  "input:not([type=range]), textarea, [contenteditable], dialog, [role=dialog], [role=alertdialog], [role=menu], [role=listbox]";

export const isTypedElsewhere = ({ target }: Event): boolean =>
  target instanceof Element && target.closest(Elsewhere) !== null;

const Digit = /^\d$/;

/**
 * Whether a press is of this key. The digits of a French keyboard need Shift,
 * so they are also told by where they are.
 */
export const isKey = (
  { key, code }: Pick<KeyboardEvent, "key" | "code">,
  wanted: string,
): boolean =>
  key === wanted ||
  (Digit.test(wanted) &&
    (code === `Digit${wanted}` || code === `Numpad${wanted}`));
