import type { Desk } from "../../lib/desks/desk";
import type { DeskCopy } from "../../lib/desks/desk-copies";
import { useElementSize } from "@shikanime-studio/design";
import { useLayoutEffect, useRef } from "react";
import { copyOf } from "../../lib/desks/desk-copies";
import { DeskPhoto } from "./DeskPhoto";

/**
 * A workspace as it looked last, small. One that nobody was at since the page
 * was loaded shows its photo alone.
 */
export function DeskView({ desk }: { desk: Desk }) {
  const copy = copyOf(desk.id);
  return (
    <div
      aria-hidden
      inert
      className="bg-body pointer-events-none text-left relative aspect-8/5 w-full overflow-hidden **:[view-transition-name:none]!"
    >
      {copy ? (
        <Shrunk copy={copy} />
      ) : (
        <div className="absolute inset-[8%] flex items-center justify-center **:object-contain">
          <DeskPhoto desk={desk} />
        </div>
      )}
    </div>
  );
}

function Shrunk({ copy }: { copy: DeskCopy }) {
  const roomRef = useRef<HTMLDivElement>(null);
  const pageRef = useRef<HTMLDivElement>(null);
  const room = useElementSize(roomRef);
  useLayoutEffect(() => {
    pageRef.current?.replaceChildren(copy.element);
    copy.settle();
  }, [copy]);
  const { width, height } = copy;
  const scale = Math.min(room.width / width, room.height / height) || 0;
  return (
    <div ref={roomRef} className="absolute inset-0">
      <div
        ref={pageRef}
        className="absolute top-0 left-0 origin-top-left"
        style={{
          ...{ width, height },
          transform: `translateX(${(room.width - width * scale) / 2}px) scale(${scale})`,
        }}
      />
    </div>
  );
}
