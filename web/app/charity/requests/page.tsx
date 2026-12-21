import type { Metadata } from "next";
import Link from "next/link";
import { charityNeeds } from "@/db/queries/charity";
import { requireRole } from "@/lib/session";
import { RequestsTable } from "./requests-table";

export const metadata: Metadata = { title: "Recent Requests" };

export default async function CharityRequestsPage() {
  const charity = await requireRole("charity");
  return (
    <>
      <div className="page-head">
        <div>
          <h1 className="page-title">Recent Requests</h1>
          <p className="page-lede">The food needs you have posted.</p>
        </div>
        <div className="btn-row">
          <Link className="btn btn--solid" href="/charity/post-need">
            Post a New Food Need
          </Link>
        </div>
      </div>
      <RequestsTable needs={await charityNeeds(charity.id)} />
    </>
  );
}
