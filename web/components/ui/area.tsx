"use client";

import { AREAS } from "@/lib/validation";

/** Required "which part of Nairobi" field for forms */
export function AreaField({ id, label = "Area", defaultValue = "" }: { id: string; label?: string; defaultValue?: string }) {
  return (
    <div className="field">
      <label htmlFor={id}>{label}</label>
      <select id={id} name="area" className="input" required defaultValue={defaultValue}>
        <option value="">Select an area</option>
        {AREAS.map((a) => (
          <option key={a}>{a}</option>
        ))}
      </select>
    </div>
  );
}

/** Narrow a list to one area. Only areas that occur in the list are offered. */
export function AreaFilter({ items, value, onChange }: { items: Array<{ area: string | null }>; value: string; onChange: (area: string) => void }) {
  const areas = [...new Set(items.map((i) => i.area).filter((a) => a !== null))].sort();
  if (!areas.length) return null;
  return (
    <div className="toolbar" style={{ marginBottom: "1rem" }}>
      <label>
        Area
        <select className="input input--sm" value={value} onChange={(e) => onChange(e.target.value)}>
          <option value="">All areas</option>
          {areas.map((a) => (
            <option key={a}>{a}</option>
          ))}
        </select>
      </label>
    </div>
  );
}

export const inArea = <T extends { area: string | null }>(items: T[], area: string) => items.filter((i) => !area || i.area === area);
