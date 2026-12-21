import "@/app/styles/app.css";
import { addExpiryWarnings } from "@/db/queries/donor";
import { requireRole } from "@/lib/session";

export default async function DonorLayout({ children }: { children: React.ReactNode }) {
  const donor = await requireRole("donor");
  try {
    await addExpiryWarnings(donor.id);
  } catch (err) {
    console.error("Expiry warnings failed:", err);
  }
  return children;
}
