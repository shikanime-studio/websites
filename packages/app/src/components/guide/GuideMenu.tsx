import type { Spot } from "@shikanime-studio/guide";
import {
  DropdownMenu,
  DropdownMenuRadioGroup,
  DropdownMenuRadioItem,
} from "@astryxdesign/core/DropdownMenu";
import { useStudioWords } from "@shikanime-studio/design/i18n";
import * as Pages from "@shikanime-studio/guide/pages";
import { Option } from "effect";

/** The page on screen by its name, and all others to go to. */
export function GuideMenu({
  path,
  onOpen,
}: {
  path: string;
  onOpen: (spot: Spot.Spot) => void;
}) {
  const words = useStudioWords();
  return (
    <DropdownMenu
      button={{
        label: Option.match(Pages.find(path), {
          onNone: () => words.guide,
          onSome: (page) => page.label,
        }),
        size: "sm",
        variant: "ghost",
      }}
      menuWidth={240}
    >
      <DropdownMenuRadioGroup
        label={words.guidePages}
        value={path}
        onChange={(chosen) => {
          onOpen({ path: chosen });
        }}
      >
        {Pages.all.map((page) => (
          <DropdownMenuRadioItem
            key={page.path}
            label={page.label}
            value={page.path}
          />
        ))}
      </DropdownMenuRadioGroup>
    </DropdownMenu>
  );
}
