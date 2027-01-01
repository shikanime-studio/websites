import * as fc from "fast-check";
import { expect, it } from "vitest";
import { isOverNothing } from "./among-photos";

const roles = fc.constantFrom(undefined, "dialog", "alertdialog");

/** A dialog that fades: still drawn, and with the focus, once it closed. */
function dialogOf(role: string | undefined): HTMLDialogElement {
  const dialog = document.createElement("dialog");
  dialog.tabIndex = -1;
  dialog.style.display = "block";
  if (role) dialog.setAttribute("role", role);
  document.body.appendChild(dialog);
  return dialog;
}

it("leaves the keys to a dialog while it is open, not while it fades", async () => {
  await fc.assert(
    fc.property(roles, fc.boolean(), (role, isOpen) => {
      const dialog = dialogOf(role);
      dialog.open = isOpen;
      dialog.focus();
      expect(document.activeElement).toBe(dialog);
      expect(isOverNothing()).toBe(!isOpen);
      dialog.remove();
    }),
  );
});
