"use client";

import { useState } from "react";
import { updateCase } from "@/app/actions/admin";
import { Modal } from "@/components/ui/dialogs";
import { useSubmit } from "@/components/ui/form";
import { NoteRow } from "@/components/ui/skeleton";
import { StatusBadge } from "@/components/ui/status";
import { formatDay } from "@/lib/time";
import { CASE_STATUSES } from "@/lib/validation";

type Row = {
  id: number;
  kind: string;
  offerId: number | null;
  description: string;
  status: string;
  outcome: string | null;
  createdAt: string;
  reporterName: string;
  reporterRole: string;
  reporterEmail: string;
};

export function CasesTable({ rows }: { rows: Row[] }) {
  const [status, setStatus] = useState("all");
  const [editing, setEditing] = useState<Row | null>(null);
  const { pending, onSubmit } = useSubmit(updateCase, { onSuccess: () => setEditing(null) });
  const visible = rows.filter((c) => status === "all" || c.status === status);

  return (
    <div className="panel card">
      <div className="card-head">
        <div className="toolbar">
          <label>
            Status
            <select className="input input--sm" value={status} onChange={(e) => setStatus(e.target.value)}>
              <option value="all">All</option>
              {CASE_STATUSES.map((s) => (
                <option key={s} value={s}>
                  {s}
                </option>
              ))}
            </select>
          </label>
        </div>
      </div>
      <div className="table-wrap">
        <table className="table">
          <thead>
            <tr>
              <th>ID</th>
              <th>Date</th>
              <th>From</th>
              <th>Type</th>
              <th>Details</th>
              <th>Status</th>
              <th>Action</th>
            </tr>
          </thead>
          <tbody>
            {visible.length ? (
              visible.map((c) => (
                <tr key={c.id}>
                  <td className="num">#{c.id}</td>
                  <td className="num">{formatDay(c.createdAt)}</td>
                  <td>
                    {c.reporterName}
                    <span className="cell-sub">
                      {c.reporterRole} · {c.reporterEmail}
                    </span>
                  </td>
                  <td>
                    {c.kind}
                    {c.offerId ? <span className="cell-sub">Offer #{c.offerId}</span> : null}
                  </td>
                  <td>
                    {c.description}
                    {c.outcome ? <span className="cell-sub">Reply: {c.outcome}</span> : null}
                  </td>
                  <td>
                    <StatusBadge status={c.status} />
                  </td>
                  <td>
                    <button type="button" className="btn btn--solid" onClick={() => setEditing(c)}>
                      Update
                    </button>
                  </td>
                </tr>
              ))
            ) : (
              <NoteRow colSpan={7}>{rows.length ? "No reports with this status." : "No complaints or appeals yet."}</NoteRow>
            )}
          </tbody>
        </table>
      </div>

      <Modal open={editing !== null} onClose={() => setEditing(null)} title={editing ? `${editing.kind === "appeal" ? "Appeal" : "Complaint"} #${editing.id}` : ""}>
        {editing ? (
          <form key={editing.id} onSubmit={onSubmit}>
            <input type="hidden" name="caseId" value={editing.id} />
            <p className="muted" style={{ marginBottom: "1rem" }}>
              {editing.description}
            </p>
            <div className="field">
              <label htmlFor="case-status">Status</label>
              <select id="case-status" name="status" className="input" defaultValue={editing.status}>
                {CASE_STATUSES.map((s) => (
                  <option key={s}>{s}</option>
                ))}
              </select>
            </div>
            <div className="field">
              <label htmlFor="case-outcome">Reply to the {editing.reporterRole}</label>
              <textarea id="case-outcome" name="outcome" rows={4} className="input" maxLength={2000} defaultValue={editing.outcome ?? ""} />
            </div>
            <div className="dialog-actions">
              <button type="button" className="btn btn--quiet" onClick={() => setEditing(null)}>
                Cancel
              </button>
              <button type="submit" className="btn btn--solid" disabled={pending}>
                Save
              </button>
            </div>
          </form>
        ) : null}
      </Modal>
    </div>
  );
}
