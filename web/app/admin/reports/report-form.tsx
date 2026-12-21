"use client";

import { useState } from "react";
import { DateField } from "@/components/ui/date-field";
import { PillSubmit } from "@/components/ui/form";

const REPORTS = [
  ["donations", "Donation Trends"],
  ["category", "Donations by Category"],
  ["users", "User Activity"],
  ["food", "Food Rescued"],
  ["feedback", "Feedback Summary"],
  ["approvals", "Pending & Completed Approvals"],
  ["top", "Top Donors & Charities"],
] as const;

export function ReportForm({ today }: { today: string }) {
  const [pending, setPending] = useState(false);
  const [result, setResult] = useState<{ text: string; ok: boolean } | null>(null);

  const onSubmit = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const data = new FormData(e.currentTarget);
    const params = new URLSearchParams({ type: String(data.get("type")), start: String(data.get("start")), end: String(data.get("end")) });
    setPending(true);
    setResult(null);
    try {
      const res = await fetch(`/api/admin/reports?${params}`);
      if (!res.ok) {
        const body = await res.json().catch(() => ({}));
        throw new Error(body.message ?? "Could not generate the report.");
      }
      const name = /filename="([^"]+)"/.exec(res.headers.get("Content-Disposition") ?? "")?.[1] ?? "report.csv";
      const url = URL.createObjectURL(await res.blob());
      const link = Object.assign(document.createElement("a"), { href: url, download: name });
      link.click();
      URL.revokeObjectURL(url);
      setResult({ text: `Downloaded ${name}.`, ok: true });
    } catch (err) {
      setResult({ text: err instanceof Error ? err.message : "Could not generate the report.", ok: false });
    } finally {
      setPending(false);
    }
  };

  return (
    <div className="stack">
      <form className="panel card report-form" onSubmit={onSubmit}>
        <div className="field">
          <label htmlFor="reportType">Report Type</label>
          <select id="reportType" name="type" className="input">
            {REPORTS.map(([value, label]) => (
              <option key={value} value={value}>
                {label}
              </option>
            ))}
          </select>
        </div>
        <div className="field-row">
          <div className="field">
            <label htmlFor="startDate">Start Date</label>
            <DateField id="startDate" name="start" label="Start Date" required max={today} />
          </div>
          <div className="field">
            <label htmlFor="endDate">End Date</label>
            <DateField id="endDate" name="end" label="End Date" required max={today} defaultValue={today} />
          </div>
        </div>
        <PillSubmit pending={pending} block={false}>
          Generate Report
        </PillSubmit>
      </form>
      <div className={`alert${result ? (result.ok ? " alert--success" : " alert--error") : ""}`} role="status">
        {result?.text}
      </div>
    </div>
  );
}
