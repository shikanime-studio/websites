/** What lies over the photos, or has a list of its own to choose from. */
const Elsewhere =
  "dialog, [role=dialog], [role=alertdialog], [role=menu], [role=listbox]";

/** A dialog keeps the focus for a moment after it closed, while it fades. */
const isClosed = (found: Element): boolean =>
  found instanceof HTMLDialogElement && !found.open;

/** Whether nothing lies over the page that the keys would be for. */
export const isOverNothing = (): boolean => {
  const found = document.activeElement?.closest(Elsewhere);
  return !found || isClosed(found);
};

/** Whether no text of the page is marked, which the keys would be for. */
export const hasNoTextChosen = (): boolean =>
  document.getSelection()?.isCollapsed ?? true;

/** Whether one photo is meant, and not several that are put side by side. */
export const isOnOnePhoto = (): boolean =>
  document.querySelector("[data-judging=together]") === null;

/** Whether a mark goes on to the next photo, as when they come one by one. */
export const isOneByOne = (): boolean =>
  document.querySelector("[data-judging=one]") !== null;

/** Whether keys are for the photos, and not for something over them. */
export const isAmongPhotos = (): boolean => isOverNothing() && isOnOnePhoto();
