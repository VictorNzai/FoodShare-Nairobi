import type { Metadata } from "next";
import { and, asc, eq, isNull } from "drizzle-orm";
import { db } from "@/db";
import { charityProfiles, users } from "@/db/schema";
import { requireRole } from "@/lib/session";
import { UsersTable } from "./users-table";

export const metadata: Metadata = { title: "User Management" };

const ROLES = ["donor", "charity", "admin"] as const;

export default async function UsersPage({ searchParams }: { searchParams: Promise<{ role?: string }> }) {
  const admin = await requireRole("admin");
  const requested = (await searchParams).role;
  const role = ROLES.find((r) => r === requested) ?? "donor";
  const rows = await db
    .select({
      id: users.id,
      name: users.name,
      email: users.email,
      phone: users.phone,
      status: users.status,
      emailVerifiedAt: users.emailVerifiedAt,
      createdAt: users.createdAt,
      registrationNumber: charityProfiles.registrationNumber,
      institutionType: charityProfiles.institutionType,
      address: charityProfiles.address,
      verifiedAt: charityProfiles.verifiedAt,
    })
    .from(users)
    .leftJoin(charityProfiles, eq(charityProfiles.userId, users.id))
    .where(and(eq(users.role, role), isNull(users.deletedAt)))
    .orderBy(asc(users.id));

  return (
    <>
      <div className="page-head">
        <div>
          <h1 className="page-title">User Management</h1>
          <p className="page-lede">Ban, promote or remove donors, charities and admins.</p>
        </div>
      </div>
      <UsersTable
        key={role}
        role={role}
        selfId={admin.id}
        rows={rows.map((r) => ({
          ...r,
          emailVerifiedAt: r.emailVerifiedAt?.toISOString() ?? null,
          verifiedAt: r.verifiedAt?.toISOString() ?? null,
          createdAt: r.createdAt.toISOString(),
        }))}
      />
    </>
  );
}
