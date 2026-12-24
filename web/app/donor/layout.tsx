import "@/app/styles/app.css";
import { requireRole } from "@/lib/session";

export default async function DonorLayout({ children }: { children: React.ReactNode }) {
  await requireRole("donor");
  return children;
}
