import { DropdownMenu } from "@astryxdesign/core/DropdownMenu";
import { GlobeIcon } from "./icons";
import { StudioByWidth } from "./StudioByWidth";

export interface StudioLanguage<Code extends string> {
  code: Code;
  /** In the language itself. */
  label: string;
}

/** For Hikari, whose languages are its own. The others have `StudioSettings`. */
export function StudioLanguageMenu<Code extends string>({
  label,
  languages,
  value,
  onChange,
}: {
  label: string;
  languages: readonly StudioLanguage<Code>[];
  value: Code;
  onChange: (code: Code) => void;
}) {
  const current = languages.find(({ code }) => code === value);
  return (
    <StudioByWidth>
      {(isIconOnly) => (
        <DropdownMenu
          alignment="end"
          button={{
            label,
            children: current?.label,
            variant: "ghost",
            size: "sm",
            icon: <GlobeIcon />,
            isIconOnly,
          }}
          hasChevron={!isIconOnly}
          items={languages.map(({ code, label: name }) => ({
            id: code,
            label: <span lang={code}>{name}</span>,
            endContent: code === value ? "✓" : undefined,
            onClick: () => {
              onChange(code);
            },
          }))}
        />
      )}
    </StudioByWidth>
  );
}
