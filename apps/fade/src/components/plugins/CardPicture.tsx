import type { Tried } from "../../lib/plugins/tried";
import { useAtomValue } from "@effect/atom-react";
import { getOrElse, isFailure } from "effect/reactivity/AsyncResult";
import { useRef, useState } from "react";
import { useSeen } from "../../hooks/useSeen";
import { useWords } from "../../i18n/messages";
import { PAGE_POLICY } from "../../lib/config";
import { cardAtom, untriedAtom } from "../../lib/plugins/tried-atoms";
import { PluginPicture } from "./PluginPicture";

interface CardPictureProps {
  tried: Tried;
  name: string;
  /** A press that doesn't move the line. */
  onOpen: () => void;
}

/** A small photo without a module and with it, drawn once it is on screen. */
export function CardPicture(props: CardPictureProps) {
  const ref = useRef<HTMLDivElement>(null);
  const isSeen = useSeen(ref);
  return (
    <div
      ref={ref}
      className="bg-muted has-[:focus-visible]:outline-primary flex aspect-[4/3] items-center justify-center overflow-hidden has-[:focus-visible]:outline-2"
    >
      {isSeen && <Picture {...props} />}
    </div>
  );
}

function Picture({ tried, name, onOpen }: CardPictureProps) {
  const t = useWords();
  const [split, setSplit] = useState(0.5);
  const before = useAtomValue(untriedAtom(PAGE_POLICY.edge.card));
  const after = useAtomValue(cardAtom(tried));
  if (isFailure(before) || isFailure(after)) {
    return (
      <span className="studio-setting__hint">{t("plugins.noPicture")}</span>
    );
  }
  return (
    <div
      aria-busy={after._tag === "Initial"}
      className="relative h-full w-full overflow-hidden"
    >
      <PluginPicture
        after={getOrElse(after, () => null)}
        before={getOrElse(before, () => null)}
        isWaiting
        name={name}
        onPress={onOpen}
        onSplit={setSplit}
        split={split}
      />
    </div>
  );
}
