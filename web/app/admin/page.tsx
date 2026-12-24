import type { Metadata } from "next";
import Link from "next/link";
import { dashboardStats, donationsByCategory, monthlyDonations, recentFeedback } from "@/db/queries/admin";
import { DonationCharts } from "@/components/admin/charts";
import { FeedbackTable } from "@/components/admin/feedback-table";
import { formatQuantity, otherTotals, totalKg } from "@/lib/format";
import { requireRole } from "@/lib/session";

export const metadata: Metadata = { title: "Admin Dashboard" };

export default async function AdminDashboard() {
  const admin = await requireRole("admin");
  const [stats, months, categories, feedback] = await Promise.all([dashboardStats(), monthlyDonations(), donationsByCategory(), recentFeedback()]);
  const other = otherTotals(stats.food);

  return (
    <>
      <div className="page-head">
        <div>
          <h1 className="page-title">Admin Dashboard</h1>
          <p className="page-lede">Welcome back, {admin.name}.</p>
        </div>
        <div className="btn-row">
          <Link className="btn" href="/admin/reports">
            Download Reports
          </Link>
        </div>
      </div>
      <div className="stack">
        <div className="stat-grid">
          <div className="stat">
            <span className="stat-label">Total Food Rescued</span>
            <span className="stat-value">{formatQuantity(totalKg(stats.food), "kg")}</span>
            {other ? <span className="cell-sub">and {other}</span> : null}
          </div>
          <Link className="stat" href="/admin/users?role=donor" title="View all donors">
            <span className="stat-label">Active Donors</span>
            <span className="stat-value">{stats.donors}</span>
          </Link>
          <Link className="stat" href="/admin/users?role=charity" title="View all charities">
            <span className="stat-label">Active Charities</span>
            <span className="stat-value">{stats.charities}</span>
          </Link>
          <Link className="stat" href="/admin/verifications?status=pending" title="View pending approvals">
            <span className="stat-label">Pending Approvals</span>
            <span className="stat-value">{stats.pending}</span>
          </Link>
        </div>
        <div className="panel card">
          <div className="card-head">
            <h2 className="card-title">Quick Actions</h2>
          </div>
          <div className="btn-row">
            <Link className="btn btn--solid" href="/admin/verifications">
              Verify Institutions
            </Link>
            <Link className="btn btn--solid" href="/admin/users">
              Manage Users
            </Link>
            <Link className="btn" href="/admin/reports">
              Generate Reports
            </Link>
          </div>
        </div>
        <DonationCharts months={months} categories={categories} />
        <FeedbackTable rows={feedback.map((f) => ({ ...f, createdAt: new Date(f.createdAt).toISOString() }))} />
      </div>
    </>
  );
}
