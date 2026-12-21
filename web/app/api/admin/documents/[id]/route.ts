import { eq } from "drizzle-orm";
import { db } from "@/db";
import { charityVerifications } from "@/db/schema";
import { getCurrentUser } from "@/lib/session";
import { signedDocumentUrl } from "@/lib/storage";

// GET /api/admin/documents/:verificationId?doc=tax|incorporation
// Admins only: redirects to a link that works for five minutes.
export async function GET(request: Request, { params }: { params: Promise<{ id: string }> }) {
  const user = await getCurrentUser();
  if (user?.role !== "admin") return new Response("Not allowed.", { status: 403 });

  const id = Number((await params).id);
  const doc = new URL(request.url).searchParams.get("doc");
  if (!Number.isInteger(id) || id <= 0 || (doc !== "tax" && doc !== "incorporation")) return new Response("Not found.", { status: 404 });

  const [row] = await db
    .select({ tax: charityVerifications.taxDocKey, incorporation: charityVerifications.incorporationDocKey })
    .from(charityVerifications)
    .where(eq(charityVerifications.id, id));
  if (!row) return new Response("Not found.", { status: 404 });

  return new Response(null, { status: 302, headers: { Location: await signedDocumentUrl(row[doc]), "Cache-Control": "no-store" } });
}
