import type { ContextMenuOption } from "@astryxdesign/core/ContextMenu";
import type { MouseEvent, PointerEvent, ReactNode } from "react";
import { ContextMenu } from "@astryxdesign/core/ContextMenu";
import { useRef, useState } from "react";

interface StudioContextMenuProps {
  /** What the menu is for, for who can't see it. */
  label: string;
  items: readonly ContextMenuOption[];
  /**
   * For a menu around many things: chooses the one that was pressed, before the
   * menu opens. Where it answers false, the browser shows its own menu.
   */
  aim?: (pressed: Element) => boolean;
  /**
   * What a finger that stays does. `ignored` is for where it does something
   * else already, such as to drag.
   */
  finger?: "opens" | "ignored";
  /** Whether it takes the room that a row or a column has left. */
  isFilling?: boolean;
  children: ReactNode;
}

type Item = Exclude<ContextMenuOption, { type: unknown }>;

/**
 * The same items, which do what they do once the menu is closed. It gives the
 * focus back as it closes, and a field that opens has to keep it.
 */
function afterClosing(option: ContextMenuOption): ContextMenuOption {
  if (!("type" in option)) return itemAfterClosing(option);
  if (option.type === "divider") return option;
  return { ...option, items: option.items.map(itemAfterClosing) };
}

function itemAfterClosing(item: Item): Item {
  const { items, onClick } = item;
  return {
    ...item,
    ...(items && { items: items.map(afterClosing) }),
    ...(onClick && { onClick: () => queueMicrotask(onClick) }),
  };
}

/**
 * What a right click offers, with the menu key and a finger that stays as well.
 * It is a shorter way to what can also be found on the page, never the only one.
 */
export function StudioContextMenu({
  label,
  items,
  aim,
  finger = "opens",
  isFilling = false,
  children,
}: StudioContextMenuProps) {
  // Nobody has to wait for the items of a menu that is closed.
  const [state, setState] = useState<"closed" | "asked">("closed");
  const isTouchedRef = useRef(false);

  const touch = ({ pointerType }: PointerEvent) => {
    isTouchedRef.current = pointerType !== "mouse";
    if (isTouchedRef.current && finger === "opens") setState("asked");
  };
  const lift = () => {
    isTouchedRef.current = false;
  };
  const ask = (event: MouseEvent) => {
    if (finger === "ignored" && isTouchedRef.current) {
      event.preventDefault();
      event.stopPropagation();
      return;
    }
    const { target } = event;
    if (aim && !(target instanceof Element && aim(target))) {
      event.stopPropagation();
      return;
    }
    setState("asked");
  };
  return (
    <ContextMenu
      {...(isFilling && { "data-studio-filling": true })}
      label={label}
      items={state === "asked" ? items.map(afterClosing) : []}
      onOpenChange={(isOpen) => {
        if (!isOpen) setState("closed");
      }}
    >
      <div
        className="studio-context-menu"
        onContextMenu={ask}
        onPointerCancelCapture={lift}
        onPointerDownCapture={touch}
        onPointerUpCapture={lift}
        onTouchStart={(event) => {
          if (finger === "ignored") event.stopPropagation();
        }}
      >
        {children}
      </div>
    </ContextMenu>
  );
}
