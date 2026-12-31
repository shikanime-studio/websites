import type { ReactNode } from "react";
import { Popover } from "@astryxdesign/core/Popover";
import { useWords } from "../../i18n/messages";
import { FilterButton } from "./FilterButton";
import { FilterForm } from "./FilterForm";

/** The filter in a menu, which moves no photo to come up. */
export function FilterMenu({ children }: { children?: ReactNode }) {
  const t = useWords();
  return (
    <Popover
      alignment="end"
      content={
        <div className="max-h-[65dvh] overflow-y-auto">
          <FilterForm />
          {children}
        </div>
      }
      label={t("filter")}
      width={300}
    >
      <FilterButton />
    </Popover>
  );
}
