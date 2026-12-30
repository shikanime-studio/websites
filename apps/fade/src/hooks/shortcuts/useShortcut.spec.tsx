import type { CustomHotkeys } from "@tanstack/react-hotkeys";
import type { ReactNode } from "react";
import type { ShortcutId } from "../../lib/shortcuts/shortcuts";
import {
  findAppHotkeyConflicts,
  HotkeyManager,
  HotkeysProvider,
  useAppHotkeys,
} from "@tanstack/react-hotkeys";
import { act, cleanup, renderHook } from "@testing-library/react";
import * as fc from "fast-check";
import { afterEach, expect, it } from "vitest";
import { hotkeys } from "../../lib/shortcuts/hotkeys.arbitrary";
import { ShortcutIds, shortcuts } from "../../lib/shortcuts/shortcuts";
import { useShortcut } from "./useShortcut";

afterEach(() => {
  cleanup();
  HotkeyManager.resetInstance();
});

/** A settings page, where one shortcut at a time is looked at. */
const open = () => {
  const saved: CustomHotkeys[] = [{}];
  const wrapper = ({ children }: { children: ReactNode }) => (
    <HotkeysProvider
      appHotkeys={shortcuts}
      onCustomHotkeysChange={(changed) => saved.push(changed)}
    >
      {children}
    </HotkeysProvider>
  );
  const { result, rerender, unmount } = renderHook(
    ({ id }: { id: ShortcutId }) => ({
      shortcut: useShortcut(id),
      all: useAppHotkeys(),
    }),
    { wrapper, initialProps: { id: ShortcutIds[0]! } },
  );
  return { result, saved, unmount, see: (id: ShortcutId) => rerender({ id }) };
};

const step = fc.record({
  id: fc.constantFrom(...ShortcutIds),
  does: fc.oneof(
    hotkeys.map((hotkey) => ({ _tag: "ask" as const, hotkey })),
    fc.constant({ _tag: "reset" as const }),
    fc.constant({ _tag: "remove" as const }),
  ),
  then: fc.constantFrom("takeOver" as const, "keep" as const),
});

it("never gives the same keys two uses, whatever is changed", async () => {
  await fc.assert(
    fc.property(fc.array(step, { maxLength: 12 }), (steps) => {
      const { result, saved, see, unmount } = open();
      for (const { id, does, then } of steps) {
        see(id);
        const before = result.current.all;
        act(() => {
          if (does._tag === "ask") result.current.shortcut.ask(does.hotkey);
          else result.current.shortcut[does._tag]();
        });
        const isTaken = result.current.shortcut.trouble._tag === "taken";
        // Nothing changes before it was chosen.
        if (isTaken) expect(result.current.all).toEqual(before);
        act(() => result.current.shortcut[then]());
        expect(result.current.shortcut.trouble._tag).toBe("none");
        if (isTaken && then === "keep") {
          expect(result.current.all).toEqual(before);
        } else if (does._tag === "remove") {
          expect(result.current.shortcut.hotkey).toBeNull();
        } else {
          const { defaultHotkey } = shortcuts[id];
          const asked = does._tag === "ask" ? does.hotkey : defaultHotkey;
          expect(result.current.shortcut.hotkey).toBe(asked);
        }
        expect(findAppHotkeyConflicts(result.current.all)).toEqual([]);
      }
      // What is kept leads to the same shortcuts.
      const kept = saved.at(-1)!;
      for (const id of ShortcutIds) {
        const { hotkey, defaultHotkey } = result.current.all[id];
        expect(kept[id] === undefined ? defaultHotkey : kept[id]).toBe(hotkey);
      }
      unmount();
    }),
  );
});
