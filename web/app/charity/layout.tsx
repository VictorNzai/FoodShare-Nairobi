import "@/app/styles/app.css";
import { AppShell } from "@/components/shell/app-shell";
import { requireRole } from "@/lib/session";

export default async function CharityLayout({ children }: { children: React.ReactNode }) {
  return <AppShell user={await requireRole("charity")}>{children}</AppShell>;
}
