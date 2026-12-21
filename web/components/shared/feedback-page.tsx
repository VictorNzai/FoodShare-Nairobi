import Link from "next/link";
import { desc, eq } from "drizzle-orm";
import { db } from "@/db";
import { cases } from "@/db/schema";
import { StatusBadge } from "@/components/ui/status";
import type { CurrentUser } from "@/lib/session";
import { formatDateTime } from "@/lib/time";
import { CaseForm, FeedbackForm } from "./feedback-forms";

/** Feedback form, "Report a Problem" form and the person's own reports. Donors and charities. */
export async function FeedbackPage({ user, home }: { user: CurrentUser; home: string }) {
  const mine = await db.select().from(cases).where(eq(cases.reporterId, user.id)).orderBy(desc(cases.id));
  return (
    <>
      <div className="page-head">
        <div>
          <h1 className="page-title">Submit Feedback</h1>
          <p className="page-lede">Tell us what is working and what is not.</p>
        </div>
      </div>
      <div className="narrow">
        <FeedbackForm home={home} />
        <div className="stack" style={{ marginTop: "1.5rem" }}>
          <CaseForm role={user.role === "charity" ? "charity" : "donor"} />
          <div className="panel card">
            <div className="card-head">
              <h2 className="card-title">Your Reports</h2>
            </div>
            <ul className="inbox">
              {mine.length ? (
                mine.map((c) => (
                  <li key={c.id}>
                    <div>
                      <StatusBadge status={c.status} /> <strong>{c.kind}</strong>
                      {c.offerId ? ` · offer #${c.offerId}` : ""}
                    </div>
                    <div>{c.description}</div>
                    {c.outcome ? (
                      <div>
                        <strong>Reply:</strong> {c.outcome}
                      </div>
                    ) : null}
                    <span className="cell-sub">{formatDateTime(c.createdAt)}</span>
                  </li>
                ))
              ) : (
                <li className="muted">You have not reported anything.</li>
              )}
            </ul>
          </div>
        </div>
        <p style={{ marginTop: "1.5rem" }}>
          <Link className="link" href={home}>
            &larr; Back to Dashboard
          </Link>
        </p>
      </div>
    </>
  );
}
