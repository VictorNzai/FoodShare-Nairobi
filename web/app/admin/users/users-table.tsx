"use client";

import Link from "next/link";
import { useState, useTransition } from "react";
import { deleteUser, promoteUser, setUserStatus } from "@/app/actions/admin";
import { confirmDialog, Modal } from "@/components/ui/dialogs";
import { useAction } from "@/components/ui/form";
import { NoteRow } from "@/components/ui/skeleton";
import { StatusBadge } from "@/components/ui/status";
import { toast } from "@/components/ui/toast";
import { formatDay } from "@/lib/time";

type Role = "donor" | "charity" | "admin";
type Row = {
  id: number;
  name: string;
  email: string;
  phone: string | null;
  status: string;
  emailVerifiedAt: string | null;
  createdAt: string;
  registrationNumber: string | null;
  institutionType: string | null;
  address: string | null;
  verifiedAt: string | null;
};

const TABS: Array<[Role, string]> = [
  ["donor", "Donors"],
  ["charity", "Charities"],
  ["admin", "Admins"],
];

export function UsersTable({ role, rows, selfId }: { role: Role; rows: Row[]; selfId: number }) {
  const [search, setSearch] = useState("");
  const [status, setStatus] = useState("all");
  const [shown, setShown] = useState<Row | null>(null);
  const [newKey, setNewKey] = useState<{ name: string; key: string } | null>(null);
  const action = useAction();
  const [promoting, startPromote] = useTransition();

  const q = search.trim().toLowerCase();
  const visible = rows.filter((u) => (status === "all" || u.status === status) && (!q || u.name.toLowerCase().includes(q) || u.email.includes(q)));

  const remove = async (u: Row) => {
    const sure = await confirmDialog(
      role === "admin" ? `${u.name} will lose admin access.` : `${u.name} and their personal details will be deleted. Completed donations stay in the records without their name. This cannot be undone.`,
      { title: role === "admin" ? "Demote this admin?" : "Delete this user?", confirmLabel: role === "admin" ? "Demote" : "Delete", danger: true },
    );
    if (sure) action.run(() => deleteUser(u.id));
  };
  const ban = async (u: Row) => {
    const sure = await confirmDialog(
      role === "admin" ? `${u.name} is signed out and cannot log in.` : `${u.name} is signed out. Their open donations, pledges and pickups are cancelled, and everyone waiting on them is told. Unbanning does not bring these back.`,
      { title: "Ban this user?", confirmLabel: "Ban", danger: true },
    );
    if (sure) action.run(() => setUserStatus(u.id, "banned"));
  };
  const promote = async (u: Row) => {
    const sure = await confirmDialog(`${u.name} will get an admin account with the same email and password, plus an access key.`, {
      title: "Promote to admin?",
      confirmLabel: "Promote",
    });
    if (!sure) return;
    startPromote(async () => {
      const result = await promoteUser(u.id);
      if (!result.ok) return toast(result.error, "error");
      toast(result.message ?? "User promoted to admin.", "success");
      if (result.accessKey) setNewKey({ name: u.name, key: result.accessKey });
    });
  };
  const busy = action.pending || promoting;

  return (
    <div className="panel card">
      <div className="card-head">
        <div className="segmented" role="group" aria-label="User type">
          {TABS.map(([value, label]) => (
            <Link key={value} href={`/admin/users?role=${value}`} className={value === role ? "active" : undefined} aria-current={value === role ? "page" : undefined}>
              {label}
            </Link>
          ))}
        </div>
        <div className="toolbar">
          <input type="search" className="input input--sm" placeholder="Search by name or email..." aria-label="Search users by name or email" value={search} onChange={(e) => setSearch(e.target.value)} />
          <label>
            Status
            <select className="input input--sm" value={status} onChange={(e) => setStatus(e.target.value)}>
              <option value="all">All</option>
              <option value="active">Active</option>
              <option value="banned">Banned</option>
            </select>
          </label>
        </div>
      </div>
      <div className="table-wrap">
        <table className="table">
          <thead>
            <tr>
              <th>ID</th>
              <th>{role === "charity" ? "Organization" : "Name"}</th>
              <th>Email</th>
              <th>Status</th>
              <th>Action</th>
            </tr>
          </thead>
          <tbody>
            {visible.length ? (
              visible.map((u) => (
                <tr key={u.id}>
                  <td className="num">#{u.id}</td>
                  <td>{u.name}</td>
                  <td>{u.email}</td>
                  <td>
                    <StatusBadge status={u.status} />
                  </td>
                  <td>
                    <div className="btn-row">
                      <button type="button" className="btn btn--quiet" onClick={() => setShown(u)}>
                        View
                      </button>
                      {u.id === selfId ? null : (
                        <>
                          {u.status === "active" ? (
                            <button type="button" className="btn" disabled={busy} onClick={() => ban(u)}>
                              Ban
                            </button>
                          ) : (
                            <button type="button" className="btn" disabled={busy} onClick={() => action.run(() => setUserStatus(u.id, "active"))}>
                              Unban
                            </button>
                          )}
                          {role === "admin" ? null : (
                            <button type="button" className="btn" disabled={busy || u.status !== "active"} onClick={() => promote(u)}>
                              Promote
                            </button>
                          )}
                          <button type="button" className="btn btn--danger" disabled={busy} onClick={() => remove(u)}>
                            {role === "admin" ? "Demote" : "Delete"}
                          </button>
                        </>
                      )}
                    </div>
                  </td>
                </tr>
              ))
            ) : (
              <NoteRow colSpan={5}>No users found.</NoteRow>
            )}
          </tbody>
        </table>
      </div>

      <Modal open={shown !== null} onClose={() => setShown(null)} title="User Details">
        {shown ? (
          <dl className="detail-list">
            <dt>ID</dt>
            <dd>#{shown.id}</dd>
            <dt>Name</dt>
            <dd>{shown.name}</dd>
            <dt>Email</dt>
            <dd>{shown.email}</dd>
            <dt>Phone</dt>
            <dd>{shown.phone || "-"}</dd>
            <dt>Status</dt>
            <dd>
              <StatusBadge status={shown.status} />
            </dd>
            {role === "charity" ? (
              <>
                <dt>Registration No.</dt>
                <dd>{shown.registrationNumber}</dd>
                <dt>Institution Type</dt>
                <dd>{shown.institutionType}</dd>
                <dt>Address</dt>
                <dd>{shown.address || "-"}</dd>
                <dt>Verified</dt>
                <dd>{shown.verifiedAt ? formatDay(shown.verifiedAt) : "No"}</dd>
              </>
            ) : (
              <>
                <dt>Email Verified</dt>
                <dd>{shown.emailVerifiedAt ? formatDay(shown.emailVerifiedAt) : "No"}</dd>
              </>
            )}
            <dt>Joined</dt>
            <dd>{formatDay(shown.createdAt)}</dd>
          </dl>
        ) : null}
        <form method="dialog" className="dialog-actions">
          <button className="btn btn--solid">Close</button>
        </form>
      </Modal>

      <Modal open={newKey !== null} onClose={() => setNewKey(null)} title="Admin Access Key">
        <p style={{ marginBottom: "1rem" }}>
          Give this key to <strong>{newKey?.name}</strong> in person or over a secure channel. It is shown only once: it is not stored and cannot be shown again.
        </p>
        <p>
          <code className="input input--code" style={{ display: "block", userSelect: "all" }}>
            {newKey?.key}
          </code>
        </p>
        <form method="dialog" className="dialog-actions">
          <button className="btn btn--solid">I have saved it</button>
        </form>
      </Modal>
    </div>
  );
}
