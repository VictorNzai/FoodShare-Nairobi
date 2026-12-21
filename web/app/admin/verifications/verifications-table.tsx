"use client";

import { useState } from "react";
import { reviewVerification } from "@/app/actions/admin";
import { confirmDialog } from "@/components/ui/dialogs";
import { useAction } from "@/components/ui/form";
import { NoteRow } from "@/components/ui/skeleton";
import { StatusBadge } from "@/components/ui/status";
import { formatDay } from "@/lib/time";

type Row = { id: number; charityName: string; charityEmail: string; address: string; contact: string; description: string; status: string; submittedAt: string };

export function VerificationsTable({ rows, initialStatus }: { rows: Row[]; initialStatus: string }) {
  const [status, setStatus] = useState(initialStatus);
  const action = useAction();
  const visible = rows.filter((r) => status === "all" || r.status === status);

  const review = async (row: Row, decision: "approved" | "rejected") => {
    if (decision === "rejected") {
      const sure = await confirmDialog(`${row.charityName} will be told their verification was not approved.`, { title: "Reject this request?", confirmLabel: "Reject", danger: true });
      if (!sure) return;
    }
    action.run(() => reviewVerification(row.id, decision));
  };

  return (
    <div className="panel card">
      <div className="card-head">
        <div className="toolbar">
          <label>
            Status
            <select className="input input--sm" value={status} onChange={(e) => setStatus(e.target.value)}>
              <option value="all">All</option>
              <option value="pending">Pending</option>
              <option value="approved">Approved</option>
              <option value="rejected">Rejected</option>
            </select>
          </label>
        </div>
      </div>
      <div className="table-wrap">
        <table className="table">
          <thead>
            <tr>
              <th>ID</th>
              <th>Charity</th>
              <th>Description</th>
              <th>Documents</th>
              <th>Status</th>
              <th>Submitted</th>
              <th>Action</th>
            </tr>
          </thead>
          <tbody>
            {visible.length ? (
              visible.map((r) => (
                <tr key={r.id}>
                  <td className="num">#{r.id}</td>
                  <td>
                    {r.charityName}
                    <span className="cell-sub">{r.charityEmail}</span>
                    <span className="cell-sub">
                      {r.address} · {r.contact}
                    </span>
                  </td>
                  <td>{r.description}</td>
                  <td>
                    <a className="link" href={`/api/admin/documents/${r.id}?doc=tax`} target="_blank" rel="noopener noreferrer">
                      Tax certificate
                    </a>
                    <br />
                    <a className="link" href={`/api/admin/documents/${r.id}?doc=incorporation`} target="_blank" rel="noopener noreferrer">
                      Incorporation
                    </a>
                  </td>
                  <td>
                    <StatusBadge status={r.status} />
                  </td>
                  <td className="num">{formatDay(r.submittedAt)}</td>
                  <td>
                    {r.status === "pending" ? (
                      <div className="btn-row">
                        <button type="button" className="btn btn--solid" disabled={action.pending} onClick={() => review(r, "approved")}>
                          Approve
                        </button>
                        <button type="button" className="btn btn--danger" disabled={action.pending} onClick={() => review(r, "rejected")}>
                          Reject
                        </button>
                      </div>
                    ) : (
                      "-"
                    )}
                  </td>
                </tr>
              ))
            ) : (
              <NoteRow colSpan={7}>No verification requests found.</NoteRow>
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
}
