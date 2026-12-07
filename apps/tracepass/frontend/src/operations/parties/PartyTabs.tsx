import type { KeyboardEvent } from "react";
import PartyIcon from "./PartyIcon";
import type { ComponentProps } from "react";

export type PartyTab = { id: string; label: string; icon: ComponentProps<typeof PartyIcon>["name"] };

export default function PartyTabs({ tabs, selected, onSelect, prefix, label }: {
  tabs: PartyTab[];
  selected: string;
  onSelect: (id: string) => void;
  prefix: string;
  label: string;
}) {
  function onKey(event: KeyboardEvent<HTMLButtonElement>, position: number) {
    const target = event.key === "ArrowRight" ? (position + 1) % tabs.length
      : event.key === "ArrowLeft" ? (position + tabs.length - 1) % tabs.length
      : event.key === "Home" ? 0 : event.key === "End" ? tabs.length - 1 : undefined;
    if (target === undefined) return;
    event.preventDefault();
    const id = tabs[target].id;
    onSelect(id);
    document.getElementById(prefix + id)?.focus();
  }
  return <div className="party-tabs" role="tablist" aria-label={label}>
    {tabs.map((tab, index) => <button type="button" key={tab.id} id={prefix + tab.id} role="tab"
      aria-selected={selected === tab.id} aria-controls={prefix + "panel"} tabIndex={selected === tab.id ? 0 : -1}
      onKeyDown={(event) => onKey(event, index)} onClick={() => onSelect(tab.id)}>
      <PartyIcon name={tab.icon} />{tab.label}
    </button>)}
  </div>;
}
