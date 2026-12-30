import type { ReadyFilter } from "../../lib/library/ready-filters";
import {
  DropdownMenu,
  DropdownMenuDivider,
  DropdownMenuItem,
} from "@astryxdesign/core/DropdownMenu";
import { useAtomSet, useAtomValue } from "@effect/atom-react";
import { ListChecks } from "lucide-react";
import { Fragment, useState } from "react";
import { useWords } from "../../i18n/messages";
import { ReadyGroups } from "../../lib/library/ready-filters";
import { readyAtom } from "../../lib/library/shown-atoms";
import {
  chooseAtom,
  chooseFilesAtom,
  chooseOthersAtom,
} from "../../lib/photos/chosen-atoms";

/** Chooses many photos at once, of those that are shown. */
export function ChooseMenu() {
  const t = useWords();
  const [isOpen, setIsOpen] = useState(false);
  return (
    <DropdownMenu
      button={{
        label: t("choose"),
        icon: <ListChecks aria-hidden className="h-4 w-4" />,
        ...{ size: "sm", variant: "ghost" },
      }}
      hasChevron={false}
      isMenuOpen={isOpen}
      onOpenChange={setIsOpen}
      menuWidth={260}
    >
      {isOpen ? <Choices /> : null}
    </DropdownMenu>
  );
}

/** Counted only while the menu is open, as that looks at every photo. */
function Choices() {
  const t = useWords();
  const choose = useAtomSet(chooseAtom);
  const chooseOthers = useAtomSet(chooseOthersAtom);
  return (
    <>
      <DropdownMenuItem label={t("chosen.all")} onClick={() => choose("all")} />
      <DropdownMenuItem
        label={t("choose.others")}
        onClick={() => chooseOthers()}
      />
      <DropdownMenuItem
        label={t("choose.none")}
        onClick={() => choose("none")}
      />
      {ReadyGroups.map((group) => (
        <Fragment key={group[0]}>
          <DropdownMenuDivider />
          {group.map((ready) => (
            <ReadyItem key={ready} ready={ready} />
          ))}
        </Fragment>
      ))}
    </>
  );
}

function ReadyItem({ ready }: { ready: ReadyFilter }) {
  const t = useWords();
  const files = useAtomValue(readyAtom(ready));
  const choose = useAtomSet(chooseFilesAtom);
  return (
    <DropdownMenuItem
      endContent={files.length}
      isDisabled={files.length === 0}
      label={t(`filter.${ready}`)}
      onClick={() => choose(files)}
    />
  );
}
