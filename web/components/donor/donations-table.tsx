"use client";

import { useState } from "react";
import type { DonorActivity } from "@/db/queries/donor";
import { Modal } from "@/components/ui/dialogs";
import { NoteRow } from "@/components/ui/skeleton";
import { StatusBadge } from "@/components/ui/status";
import { formatQuantity } from "@/lib/format";
import { formatDateTime, formatDay, formatNairobi } from "@/lib/time";

/** The donor's offers and donations in one table, with a status filter and a details dialog */
export function DonationsTable({ rows, title, statuses }: { rows: DonorActivity[]; title: string; statuses: string[] }) {
  const [filter, setFilter] = useState("all");
  const [shown, setShown] = useState<DonorActivity | null>(null);
  const visible = rows.filter((d) => filter === "all" || d.status === filter);

  return (
    <div className="panel card">
      <div className="card-head">
        <h2 className="card-title">{title}</h2>
        <div className="toolbar">
          <label>
            Status
            <select className="input input--sm" value={filter} onChange={(e) => setFilter(e.target.value)}>
              <option value="all">All</option>
              {statuses.map((s) => (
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
              <th>Donation ID</th>
              <th>Charity</th>
              <th>Food Items</th>
              <th>Status</th>
              <th>Action</th>
            </tr>
          </thead>
          <tbody>
            {visible.length ? (
              visible.map((d) => (
                <tr key={d.key}>
                  <td className="num">#{d.id}</td>
                  <td>{d.charityName ?? "-"}</td>
                  <td>
                    {d.foodType} - {d.description}
                    <span className="cell-sub">{formatQuantity(d.quantity, d.unit)}</span>
                  </td>
                  <td>
                    <StatusBadge status={d.status} />
                    {d.status === "Scheduled" && d.pickupAt ? <span className="cell-sub">Pickup {formatNairobi(d.pickupAt)}</span> : null}
                  </td>
                  <td>
                    <button type="button" className="btn btn--quiet" onClick={() => setShown(d)}>
                      View Details
                    </button>
                  </td>
                </tr>
              ))
            ) : (
              <NoteRow colSpan={5}>{rows.length ? "No donations found for this status." : "You have not made any donations yet."}</NoteRow>
            )}
          </tbody>
        </table>
      </div>

      <Modal open={shown !== null} onClose={() => setShown(null)} title="Donation Details">
        {shown ? <Details d={shown} /> : null}
        <form method="dialog" className="dialog-actions">
          <button className="btn btn--solid">Close</button>
        </form>
      </Modal>
    </div>
  );
}

function Details({ d }: { d: DonorActivity }) {
  const rows: Array<[string, React.ReactNode]> = [
    [d.type === "offer" ? "Offer ID" : "Donation ID", `#${d.id}`],
    ["Charity", d.charityName ?? "-"],
    ["Food Type", d.foodType],
    ["Description", d.description || "-"],
    ["Quantity", formatQuantity(d.quantity, d.unit)],
    ["Expiry Date", formatDay(d.expiry)],
    ["Pickup Address", d.pickupAddress || "-"],
    ["Notes", d.notes || "-"],
    ["Created At", formatDateTime(d.createdAt)],
  ];
  if (d.status === "Scheduled" && d.pickupAt) {
    rows.push(["Pickup Time", formatNairobi(d.pickupAt)]);
    // The charity must enter this code to mark the donation as collected
    if (d.pickupCode) rows.push(["Pickup Code", <strong key="code">{d.pickupCode}</strong>]);
  }
  if (d.peopleFed != null) rows.push(["People Fed", d.peopleFed]);
  rows.push(["Status", <StatusBadge key="status" status={d.status} />]);
  return (
    <dl className="detail-list">
      {rows.map(([label, value]) => (
        <Pair key={label} label={label} value={value} />
      ))}
    </dl>
  );
}

function Pair({ label, value }: { label: string; value: React.ReactNode }) {
  return (
    <>
      <dt>{label}</dt>
      <dd>{value}</dd>
    </>
  );
}
