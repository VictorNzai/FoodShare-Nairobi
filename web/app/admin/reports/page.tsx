import type { Metadata } from "next";
import { requireRole } from "@/lib/session";
import { todayNairobi } from "@/lib/time";
import { ReportForm } from "./report-form";

export const metadata: Metadata = { title: "Generate Reports" };

export default async function ReportsPage() {
  await requireRole("admin");
  return (
    <>
      <div className="page-head">
        <div>
          <h1 className="page-title">Generate Reports</h1>
          <p className="page-lede">Choose a report and a date range. It downloads as a CSV file.</p>
        </div>
      </div>
      <ReportForm today={todayNairobi()} />
    </>
  );
}
