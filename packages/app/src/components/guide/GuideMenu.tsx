import type { Spot } from "@shikanime-studio/guide";
import {
  DropdownMenu,
  DropdownMenuRadioGroup,
  DropdownMenuRadioItem,
} from "@astryxdesign/core/DropdownMenu";
import { useStudioWords } from "@shikanime-studio/design/i18n";
import * as Pages from "@shikanime-studio/guide/pages";
import { useNavigate } from "@tanstack/react-router";
import { Option } from "effect";
import { WhatsNewAddress, WhatsNewPath } from "../../whats-new/change";

/**
 * The page on screen by its name, and all others to go to. The last one is what
 * is new, which has an address of its own.
 */
export function GuideMenu({
  path,
  onOpen,
}: {
  path: string;
  onOpen: (spot: Spot.Spot) => void;
}) {
  const words = useStudioWords();
  const navigate = useNavigate();
  return (
    <DropdownMenu
      button={{
        label: Option.match(Pages.find(path), {
          onNone: () => (path === WhatsNewPath ? words.whatsNew : words.guide),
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
          if (chosen === WhatsNewPath) void navigate({ href: WhatsNewAddress });
          else onOpen({ path: chosen });
        }}
      >
        {Pages.all.map((page) => (
          <DropdownMenuRadioItem
            key={page.path}
            label={page.label}
            value={page.path}
          />
        ))}
        <DropdownMenuRadioItem label={words.whatsNew} value={WhatsNewPath} />
      </DropdownMenuRadioGroup>
    </DropdownMenu>
  );
}
