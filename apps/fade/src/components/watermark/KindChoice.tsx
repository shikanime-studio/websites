import type { Kind } from "../../lib/watermark/watermark";
import {
  SegmentedControl,
  SegmentedControlItem,
} from "@astryxdesign/core/SegmentedControl";
import { useAtom } from "@effect/atom-react";
import { useStudioUser } from "@shikanime-studio/foundation/auth/client";
import { Schema } from "effect";
import { useWords } from "../../i18n/messages";
import { KindSchema, usualText } from "../../lib/watermark/watermark";
import { watermarkChoiceAtom } from "../../lib/watermark/watermark-atoms";

const isKind = Schema.is(KindSchema);

/** Whether there is a watermark, and of what. */
export function KindChoice() {
  const t = useWords();
  const user = useStudioUser();
  const [{ kind, text }, change] = useAtom(watermarkChoiceAtom);
  const choose = (kind: Kind) => {
    const isFirst = kind === "text" && text === "";
    change({
      kind,
      ...(isFirst && { text: usualText(user?.name, new Date()) }),
    });
  };
  return (
    <SegmentedControl
      label={t("watermark")}
      size="sm"
      value={kind}
      onChange={(value) => isKind(value) && choose(value)}
    >
      {KindSchema.literals.map((value) => (
        <SegmentedControlItem
          key={value}
          value={value}
          label={t(`watermark.${value}`)}
        />
      ))}
    </SegmentedControl>
  );
}
