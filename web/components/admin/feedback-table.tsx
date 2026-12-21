"use client";

import { useState } from "react";
import { NoteRow } from "@/components/ui/skeleton";
import { formatDay } from "@/lib/time";
import { FEEDBACK_CATEGORIES } from "@/lib/validation";

const PAGE_SIZE = 8;
type Row = { id: number; createdAt: string; role: string | null; userId: number | null; name: string | null; category: string; rating: number | null; comment: string };

export function FeedbackTable({ rows }: { rows: Row[] }) {
  const [rating, setRating] = useState("all");
  const [category, setCategory] = useState("all");
  const [page, setPage] = useState(1);

  const filtered = rows.filter(
    (f) => (rating === "all" || (rating === "none" ? f.rating == null : f.rating === Number(rating))) && (category === "all" || f.category === category),
  );
  const pages = Math.ceil(filtered.length / PAGE_SIZE) || 1;
  const current = Math.min(page, pages);
  const shown = filtered.slice((current - 1) * PAGE_SIZE, current * PAGE_SIZE);
  const filter = (set: (v: string) => void) => (e: React.ChangeEvent<HTMLSelectElement>) => {
    set(e.target.value);
    setPage(1);
  };

  return (
    <div className="panel card">
      <div className="card-head">
        <h2 className="card-title">Recent Feedback</h2>
        <div className="toolbar">
          <label>
            Rating
            <select className="input input--sm" value={rating} onChange={filter(setRating)}>
              <option value="all">All</option>
              {[5, 4, 3, 2, 1].map((r) => (
                <option key={r} value={r}>
                  {r}
                </option>
              ))}
              <option value="none">No Rating</option>
            </select>
          </label>
          <label>
            Category
            <select className="input input--sm" value={category} onChange={filter(setCategory)}>
              <option value="all">All</option>
              {FEEDBACK_CATEGORIES.map((c) => (
                <option key={c} value={c}>
                  {c}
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
              <th>Date</th>
              <th>User</th>
              <th>Category</th>
              <th>Name</th>
              <th>Rating</th>
              <th>Comment</th>
            </tr>
          </thead>
          <tbody>
            {shown.length ? (
              shown.map((f) => (
                <tr key={f.id}>
                  <td className="num">{formatDay(f.createdAt)}</td>
                  <td>{f.role ? `${f.role[0].toUpperCase()}${f.role.slice(1)} #${f.userId}` : "Deleted user"}</td>
                  <td>{f.category}</td>
                  <td>{f.name ?? "-"}</td>
                  <td className="num">{f.rating ?? "-"}</td>
                  <td>{f.comment}</td>
                </tr>
              ))
            ) : (
              <NoteRow colSpan={6}>{rows.length ? "No feedback found for this filter." : "No feedback yet."}</NoteRow>
            )}
          </tbody>
        </table>
      </div>
      {pages > 1 ? (
        <nav className="pagination" aria-label="Feedback pages">
          <button type="button" className="btn btn--quiet" disabled={current === 1} onClick={() => setPage(current - 1)}>
            Previous
          </button>
          {Array.from({ length: pages }, (_, i) => i + 1).map((p) => (
            <button key={p} type="button" className="btn btn--quiet" aria-current={p === current ? "page" : undefined} onClick={() => setPage(p)}>
              {p}
            </button>
          ))}
          <button type="button" className="btn btn--quiet" disabled={current === pages} onClick={() => setPage(current + 1)}>
            Next
          </button>
        </nav>
      ) : null}
    </div>
  );
}
