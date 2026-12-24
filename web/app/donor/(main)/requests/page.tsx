import type { Metadata } from "next";
import { openNeeds } from "@/db/queries/needs";
import { requireRole } from "@/lib/session";
import { NeedCards } from "./need-cards";

export const metadata: Metadata = { title: "Charity Food Requests" };

export default async function CharityRequestsPage() {
  await requireRole("donor");
  const needs = await openNeeds();
  return (
    <>
      <div className="page-head">
        <div>
          <h1 className="page-title">Charity Food Requests</h1>
          <p className="page-lede">What charities need right now. Pledge to bring all of a request, or part of it.</p>
        </div>
      </div>
      {needs.length ? <NeedCards needs={needs} /> : <p className="muted">No open requests from charities at this time.</p>}
    </>
  );
}
