import type { ReactNode } from "react";
import { Tab, TabList } from "@astryxdesign/core/TabList";
import { Activity, useId, useState } from "react";

export interface TabItem<Value extends string = string> {
  /** What tells the tab from the others, the same in every language. */
  value: Value;
  /** What the tab says. */
  label: string;
  content: ReactNode;
}

interface TabsProps<Value extends string> {
  /** The one that is open, for a page that keeps it. */
  selected?: Value;
  onSelect?: (value: Value) => void;
  defaultTab: Value;
  tabs: ReadonlyArray<TabItem<Value>>;
}

/** Tabs over their panels. A panel that is left keeps its state. */
export function Tabs<Value extends string>({
  defaultTab,
  onSelect,
  selected: kept,
  tabs,
}: TabsProps<Value>) {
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
    <div className="flex flex-col gap-6">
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
        <Activity
          key={value}
          mode={value === selected ? "visible" : "hidden"}
        >
          <div aria-label={label} id={`${id}-${index}`} role="tabpanel">
            {content}
          </div>
        </Activity>
      ))}
    </div>
  );
}
