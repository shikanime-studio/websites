import type { ReactNode } from "react";
import { Tab, TabList } from "@astryxdesign/core/TabList";
import { Activity, useId, useState } from "react";

export interface TabItem {
  /** What the tab says, and what tells it from the others. */
  label: string;
  content: ReactNode;
}

interface TabsProps {
  /** The one that is open, for a page that keeps it. */
  selected?: string;
  onSelect?: (label: string) => void;
  defaultTab: string;
  tabs: ReadonlyArray<TabItem>;
}

/** Tabs over their panels. A panel that is left keeps its state. */
export function Tabs({
  defaultTab,
  onSelect,
  selected: kept,
  tabs,
}: TabsProps) {
  const id = useId();
  const [own, setOwn] = useState(defaultTab);
  const selected = kept ?? own;
  const select = (label: string) => {
    setOwn(label);
    onSelect?.(label);
  };

  return (
    <div className="flex flex-col gap-6">
      <TabList onChange={select} role="tablist" value={selected}>
        {tabs.map(({ label }, index) => (
          <Tab
            key={label}
            label={label}
            panelId={`${id}-${index}`}
            value={label}
          />
        ))}
      </TabList>
      {tabs.map(({ label, content }, index) => (
        <Activity
          key={label}
          mode={label === selected ? "visible" : "hidden"}
        >
          <div aria-label={label} id={`${id}-${index}`} role="tabpanel">
            {content}
          </div>
        </Activity>
      ))}
    </div>
  );
}
