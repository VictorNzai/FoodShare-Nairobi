import type { Metadata } from "next";
import Link from "next/link";
import { eq } from "drizzle-orm";
import { db } from "@/db";
import { charityProfiles } from "@/db/schema";
import { requireRole } from "@/lib/session";
import { NeedForm } from "./need-form";

export const metadata: Metadata = { title: "Post a Food Need" };

export default async function PostFoodNeedPage() {
  const charity = await requireRole("charity");
  const [profile] = await db.select({ area: charityProfiles.area }).from(charityProfiles).where(eq(charityProfiles.userId, charity.id));
  return (
    <>
      <div className="page-head">
        <div>
          <h1 className="page-title">Post a New Food Need</h1>
          <p className="page-lede">Tell donors what you need and where to bring it.</p>
        </div>
      </div>
      <div className="narrow">
        {charity.charityVerifiedAt ? (
          <NeedForm area={profile?.area ?? ""} />
        ) : (
          <div className="panel card">
            <p className="alert alert--error" style={{ marginBottom: "1rem" }}>
              Your charity must be verified before you can post food needs.
            </p>
            <Link className="btn btn--solid" href="/charity/profile">
              Verify Your Charity
            </Link>
          </div>
        )}
        <p style={{ marginTop: "1.5rem" }}>
          <Link className="link" href="/charity">
            &larr; Back to Dashboard
          </Link>
        </p>
      </div>
    </>
  );
}
