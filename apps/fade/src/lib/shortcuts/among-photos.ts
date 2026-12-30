/** What lies over the photos, or has a list of its own to choose from. */
const Elsewhere =
  "dialog, [role=dialog], [role=alertdialog], [role=menu], [role=listbox]";

/** Whether keys are for the photos, and not for something over them. */
export const isAmongPhotos = (): boolean =>
  !document.activeElement?.closest(Elsewhere);
