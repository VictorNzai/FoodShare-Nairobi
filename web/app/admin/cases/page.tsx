import type { Metadata } from "next";
import { desc, eq } from "drizzle-orm";
import { db } from "@/db";
import { cases, users } from "@/db/schema";
import { requireRole } from "@/lib/session";
import { CasesTable } from "./cases-table";

export const metadata: Metadata = { title: "Complaints & Appeals" };

export default async function CasesPage() {
  await requireRole("admin");
  const rows = await db
    .select({
      id: cases.id,
      kind: cases.kind,
      offerId: cases.offerId,
      description: cases.description,
      status: cases.status,
      outcome: cases.outcome,
      createdAt: cases.createdAt,
      reporterName: users.name,
      reporterRole: users.role,
      reporterEmail: users.email,
    })
    .from(cases)
    .innerJoin(users, eq(users.id, cases.reporterId))
    .orderBy(desc(cases.id));
  return (
    <>
      <div className="page-head">
        <div>
          <h1 className="page-title">Complaints &amp; Appeals</h1>
          <p className="page-lede">Reports from donors and charities. Your reply is sent to the person who reported it.</p>
        </div>
      </div>
      <CasesTable rows={rows.map((r) => ({ ...r, createdAt: r.createdAt.toISOString() }))} />
    </>
  );
}
