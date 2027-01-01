import { DropdownMenu } from "@astryxdesign/core/DropdownMenu";
import { useNavigate } from "@tanstack/react-router";
import { FolderOpen, Plus } from "lucide-react";
import { useStarts } from "../../hooks/desks/useStarts";
import { useWords } from "../../i18n/messages";

/** An empty one, for another project or for the same photos once more. */
export function NewDesk() {
  const t = useWords();
  const navigate = useNavigate();
  const starts = useStarts();
  const again = starts.map(({ id, name, run }) => ({
    ...{ id, label: name, onClick: run },
  }));
  return (
    <li className="flex flex-col gap-2">
      <DropdownMenu
        button={{
          label: t("desk.new"),
          tooltip: t("desk.new"),
          isIconOnly: true,
          variant: "ghost",
          icon: <Plus aria-hidden />,
          className:
            "border-border text-secondary aspect-8/5 h-auto w-full border-2 border-dashed [&_svg]:size-9",
        }}
        hasChevron={false}
        items={[
          {
            label: t("desk.empty"),
            icon: <FolderOpen aria-hidden className="h-4 w-4" />,
            onClick: () => void navigate({ to: "/" }),
          },
          ...(again.length > 0
            ? [
                {
                  ...{ type: "section" as const, title: t("desk.again") },
                  items: again,
                },
              ]
            : []),
        ]}
        menuWidth={260}
      />
      <span aria-hidden className="text-secondary font-mono uppercase">
        {t("desk.new")}
      </span>
    </li>
  );
}
