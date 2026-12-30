import type { ReactNode } from "react";
import { Tab, TabList } from "@astryxdesign/core/TabList";
import { Activity, useId, useState } from "react";

export interface StudioTabItem<Value extends string = string> {
  /** What tells the tab from the others, the same in every language. */
  value: Value;
  /** What the tab says. */
  label: string;
  content: ReactNode;
}

interface StudioTabsProps<Value extends string> {
  /** The one that is open, for a page that keeps it. */
  selected?: Value;
  onSelect?: (value: Value) => void;
  defaultTab: Value;
  tabs: ReadonlyArray<StudioTabItem<Value>>;
}

/** Tabs over their panels. A panel that is left keeps its state. */
export function StudioTabs<Value extends string>({
  defaultTab,
  onSelect,
  selected: kept,
  tabs,
}: StudioTabsProps<Value>) {
  const id = useId();
  const [own, setOwn] = useState<Value>(defaultTab);
  const selected = kept ?? own;
  const select = (next: string) => {
    const tab = tabs.find(({ value }) => value === next);
    if (!tab) return;
    setOwn(tab.value);
    onSelect?.(tab.value);
  };

  return (
    <div className="studio-tab-panels">
      <TabList onChange={select} role="tablist" value={selected}>
        {tabs.map(({ label, value }, index) => (
          <Tab
            key={value}
            label={label}
            panelId={`${id}-${index}`}
            value={value}
          />
        ))}
      </TabList>
      {tabs.map(({ label, value, content }, index) => (
        <Activity key={value} mode={value === selected ? "visible" : "hidden"}>
          <div aria-label={label} id={`${id}-${index}`} role="tabpanel">
            {content}
          </div>
        </Activity>
      ))}
    </div>
  );
}
