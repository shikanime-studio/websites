import { DropdownMenu } from "@astryxdesign/core/DropdownMenu";
import { Plus, ScanFace } from "lucide-react";
import { useAddedSteps } from "../../hooks/edits/useStepActions";
import { useIsSmall } from "../../hooks/useIsPhone";
import { useWords } from "../../i18n/messages";
import { menuOf } from "../../lib/menu";

/**
 * The one way to a new step: for a part of the photo, or a retouch, of which
 * there are many. A slider for the whole photo makes its step by itself.
 */
export function AddStep() {
  const t = useWords();
  const isSmall = useIsSmall();
  const { parts, retouches } = useAddedSteps();
  return (
    <DropdownMenu
      button={{
        label: t("graph.add"),
        icon: <Plus className={isSmall ? "h-5 w-5" : "h-4 w-4"} />,
        ...(isSmall
          ? { isIconOnly: true, variant: "ghost", tooltip: t("graph.add") }
          : { size: "sm", variant: "secondary" }),
      }}
      hasChevron={false}
      placement="above"
      alignment="end"
      items={[
        {
          ...{ type: "section", id: "parts", title: t("graph.parts") },
          items: menuOf(parts),
        },
        { type: "divider" },
        {
          ...{ id: "retouch", label: t("graph.retouch") },
          icon: <ScanFace className="h-4 w-4" />,
          items: menuOf(retouches),
        },
      ]}
    />
  );
}
