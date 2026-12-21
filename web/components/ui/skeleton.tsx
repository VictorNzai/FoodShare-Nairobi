// Loading placeholders, as skeletonRows/skeletonCards/skeletonDetails in js/ui.js.
// Styles: LOADING SKELETONS in design-system.css.

const WIDTHS = [72, 54, 86, 63, 78, 48, 68];

export function Skeleton({ width, kind }: { width?: string; kind?: "badge" | "btn" | "pill" }) {
  return (
    <span
      className={`skeleton${kind ? ` skeleton--${kind}` : ""}`}
      style={width ? ({ "--w": width } as React.CSSProperties) : undefined}
    />
  );
}

export type CellKind = "num" | "text" | "badge" | "btn" | "two";

function Cell({ kind, i }: { kind: CellKind; i: number }) {
  const w = WIDTHS[i % WIDTHS.length];
  if (kind === "badge" || kind === "btn") return <Skeleton kind={kind} />;
  if (kind === "num") return <Skeleton width={`${3 + (i % 3)}ch`} />;
  if (kind === "two")
    return (
      <>
        <Skeleton width={`${w}%`} />
        <Skeleton width={`${w * 0.6}%`} />
      </>
    );
  return <Skeleton width={`${w}%`} />;
}

/** Placeholder table rows. One entry per column says what the cell will hold. */
export function SkeletonRows({ cells, rows = 5 }: { cells: CellKind[]; rows?: number }) {
  return (
    <>
      {Array.from({ length: rows }, (_, r) => (
        <tr key={r} className="skeleton-row" aria-hidden={r ? true : undefined}>
          {cells.map((kind, c) => (
            <td key={c}>
              {r || c ? null : <span className="sr-only">Loading…</span>}
              <span aria-hidden="true">
                <Cell kind={kind} i={r * 3 + c} />
              </span>
            </td>
          ))}
        </tr>
      ))}
    </>
  );
}

/** A table card whose body is placeholder rows; used by loading.tsx files. */
export function SkeletonTable({ head, cells, rows }: { head: string[]; cells: CellKind[]; rows?: number }) {
  return (
    <div className="table-wrap">
      <table className="table">
        <thead>
          <tr>
            {head.map((h) => (
              <th key={h}>{h}</th>
            ))}
          </tr>
        </thead>
        <tbody aria-busy="true">
          <SkeletonRows cells={cells} rows={rows} />
        </tbody>
      </table>
    </div>
  );
}

/** Placeholder cards for a .card-grid */
export function SkeletonCards({ count = 6 }: { count?: number }) {
  return (
    <>
      <span className="sr-only">Loading…</span>
      {Array.from({ length: count }, (_, i) => (
        <div key={i} className="panel card card--stack" aria-hidden="true">
          <div className="card-heading">
            <Skeleton width={`${WIDTHS[i % 7] - 15}%`} />
          </div>
          <p className="muted">
            <Skeleton width={`${WIDTHS[(i + 2) % 7]}%`} />
          </p>
          <p className="muted">
            <Skeleton width={`${WIDTHS[(i + 4) % 7]}%`} />
          </p>
          <div className="card-foot">
            <Skeleton width="7rem" kind="btn" />
          </div>
        </div>
      ))}
    </>
  );
}

/** Placeholder label/value pairs for a .detail-list */
export function SkeletonDetails({ count = 4 }: { count?: number }) {
  return (
    <>
      <dt className="sr-only">Loading…</dt>
      {Array.from({ length: count }, (_, i) => (
        <SkeletonPair key={i} i={i} />
      ))}
    </>
  );
}

function SkeletonPair({ i }: { i: number }) {
  return (
    <>
      <dt aria-hidden="true">
        <Skeleton width={`${4 + (i % 3)}rem`} />
      </dt>
      <dd aria-hidden="true">
        <Skeleton width={`${WIDTHS[i % 7]}%`} />
      </dd>
    </>
  );
}

/** One full-width table row for empty and error messages */
export function NoteRow({ colSpan, children }: { colSpan: number; children: React.ReactNode }) {
  return (
    <tr>
      <td className="table-note" colSpan={colSpan}>
        {children}
      </td>
    </tr>
  );
}
