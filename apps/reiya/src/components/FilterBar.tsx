import type { ReactNode } from "react";
import { ToggleButton } from "@astryxdesign/core/ToggleButton";
import { ChevronDown } from "lucide-react";

export interface FilterButtonProps {
  label: string;
  active?: boolean;
  hasDropdown?: boolean;
  onClick?: () => void;
}

export function FilterButton({
  label,
  active = false,
  hasDropdown,
  onClick,
}: FilterButtonProps) {
  return (
    <ToggleButton
      isPressed={active}
      label={label}
      onPressedChange={() => onClick?.()}
    >
      <span className="inline-flex items-center gap-2">
        {label}
        {hasDropdown && <ChevronDown aria-hidden className="h-4 w-4" />}
      </span>
    </ToggleButton>
  );
}

interface FilterBarProps {
  children?: ReactNode;
}

export function FilterBar({ children }: FilterBarProps) {
  return (
    <div className="scrollbar-hide flex gap-3 overflow-x-auto pb-2">
      {children}
    </div>
  );
}
