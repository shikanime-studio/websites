import type { CustomHotkeys } from "@tanstack/react-hotkeys";
import type { ReactNode } from "react";
import type { ShortcutId } from "../../lib/shortcuts/shortcuts";
import {
  findAppHotkeyConflicts,
  HotkeyManager,
  HotkeysProvider,
  useAppHotkeys,
} from "@tanstack/react-hotkeys";
import * as fc from "fast-check";
import { afterEach, expect, it } from "vitest";
import { cleanup, renderHook } from "vitest-browser-react";
import { hotkeys } from "../../lib/shortcuts/hotkeys.arbitrary";
import { ShortcutIds, shortcuts } from "../../lib/shortcuts/shortcuts";
import { useShortcut } from "./useShortcut";

afterEach(async () => {
  await cleanup();
  HotkeyManager.resetInstance();
});

/** A settings page, where one shortcut at a time is looked at. */
const open = async () => {
  const saved: CustomHotkeys[] = [{}];
  const wrapper = ({ children }: { children: ReactNode }) => (
    <HotkeysProvider
      appHotkeys={shortcuts}
      onCustomHotkeysChange={(changed) => saved.push(changed)}
    >
      {children}
    </HotkeysProvider>
  );
  const { act, result, rerender, unmount } = await renderHook(
    (id: ShortcutId = ShortcutIds[0]!) => ({
      shortcut: useShortcut(id),
      all: useAppHotkeys(),
    }),
    { wrapper },
  );
  return { act, result, saved, unmount, see: rerender };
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
    fc.asyncProperty(fc.array(step, { maxLength: 12 }), async (steps) => {
      const { act, result, saved, see, unmount } = await open();
      for (const { id, does, then } of steps) {
        await see(id);
        const before = result.current.all;
        await act(() => {
          if (does._tag === "ask") result.current.shortcut.ask(does.hotkey);
          else result.current.shortcut[does._tag]();
        });
        const isTaken = result.current.shortcut.trouble._tag === "Taken";
        // Nothing changes before it was chosen.
        if (isTaken) expect(result.current.all).toEqual(before);
        await act(() => result.current.shortcut[then]());
        expect(result.current.shortcut.trouble._tag).toBe("None");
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
      await unmount();
    }),
  );
});
