// Status as a coloured badge. Unknown statuses get the neutral style.
const STATUS_KIND: Record<string, string> = {
  active: "success",
  approved: "success",
  verified: "success",
  completed: "success",
  delivered: "success",
  pending: "warning",
  scheduled: "warning",
  "picked up": "warning",
  "not verified": "warning",
  "verification pending": "warning",
  banned: "danger",
  rejected: "danger",
  denied: "danger",
  cancelled: "danger",
  resolved: "success",
  open: "warning",
  "in review": "warning",
  "expires soon": "warning",
  dismissed: "danger",
  urgent: "danger",
  expired: "danger",
  late: "danger",
};

export function StatusBadge({ status }: { status: string | null | undefined }) {
  const kind = STATUS_KIND[String(status || "").toLowerCase()];
  return <span className={`badge${kind ? ` badge--${kind}` : ""}`}>{status || "unknown"}</span>;
}
