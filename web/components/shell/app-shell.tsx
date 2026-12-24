import Link from "next/link";
import { desc, eq } from "drizzle-orm";
import { db } from "@/db";
import { notifications } from "@/db/schema";
import type { CurrentUser } from "@/lib/session";
import { Logo } from "@/components/ui/icon";
import { initials } from "@/lib/format";
import { AutoRefresh, ShellNav, MenuButton, Overlay, InboxButton, LogoutButton, type NavItem } from "./shell-client";

const NAV: Record<CurrentUser["role"], { label: string; items: NavItem[] }> = {
  donor: {
    label: "Donor",
    items: [
      { href: "/donor", label: "Dashboard", icon: "dashboard", exact: true },
      { href: "/donor/donations", label: "Donations", icon: "box" },
      { href: "/donor/charities", label: "Charities", icon: "heart" },
      { href: "/donor/requests", label: "Charity Requests", icon: "list" },
      { href: "/donor/account", label: "Account", icon: "user" },
      { href: "/donor/feedback", label: "Feedback", icon: "message" },
    ],
  },
  charity: {
    label: "Charity",
    items: [
      { href: "/charity", label: "Dashboard", icon: "dashboard", exact: true },
      { href: "/charity/post-need", label: "Post Food Need", icon: "plus" },
      { href: "/charity/offers", label: "Browse Donor Offers", icon: "inbox" },
      { href: "/charity/requests", label: "Requests", icon: "list" },
      { href: "/charity/profile", label: "Profile", icon: "user" },
      { href: "/charity/feedback", label: "Feedback", icon: "message" },
    ],
  },
  admin: {
    label: "Admin Panel",
    items: [
      { href: "/admin", label: "Dashboard", icon: "dashboard", exact: true },
      { href: "/admin/verifications", label: "Charity Verifications", icon: "shield" },
      { href: "/admin/users", label: "User Management", icon: "users" },
      { href: "/admin/reports", label: "Reports", icon: "report" },
      { href: "/admin/cases", label: "Complaints & Appeals", icon: "flag" },
      { href: "/admin/pickups", label: "Pickups & Impact", icon: "clock" },
      { href: "/admin/account", label: "Account", icon: "user" },
    ],
  },
};

/** Sidebar, mobile menu and inbox around every signed-in page. */
export async function AppShell({ user, children }: { user: CurrentUser; children: React.ReactNode }) {
  const nav = NAV[user.role];
  // Nudge donors to verify their email, and charities their documents
  const alertOn =
    user.role === "donor" && !user.emailVerifiedAt
      ? "/donor/account"
      : user.role === "charity" && !user.charityVerifiedAt
        ? "/charity/profile"
        : null;
  const inbox = await db
    .select({ id: notifications.id, message: notifications.message, link: notifications.link, readAt: notifications.readAt, createdAt: notifications.createdAt })
    .from(notifications)
    .where(eq(notifications.userId, user.id))
    .orderBy(desc(notifications.id))
    .limit(30);

  return (
    <div className="app">
      <div className="app-topbar">
        <MenuButton />
        <span className="app-logo">FoodShare Nairobi</span>
      </div>
      <Overlay />
      <AutoRefresh />
      <aside className="app-sidebar" id="appSidebar">
        <Link href="/" className="app-logo">
          <Logo />
          <span>FoodShare Nairobi</span>
        </Link>
        <div className="app-role">{nav.label}</div>
        <ShellNav label={nav.label} items={nav.items} alertOn={alertOn} />
        <div className="app-sidebar-foot">
          <div className="app-user">
            <span className="avatar">{initials(user.name)}</span>
            <span>{user.name}</span>
          </div>
          <nav className="app-nav" aria-label="Account">
            <InboxButton
              items={inbox.map((n) => ({ id: n.id, message: n.message, link: n.link, read: Boolean(n.readAt), createdAt: n.createdAt.toISOString() }))}
            />
            <LogoutButton />
          </nav>
        </div>
      </aside>
      <main className="app-main">
        {children}
        <footer className="app-foot">
          <p>&copy; {new Date().getFullYear()} FoodShare. All rights reserved.</p>
        </footer>
      </main>
    </div>
  );
}
