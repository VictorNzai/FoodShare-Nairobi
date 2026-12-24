"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useEffect, useRef, useState, useTransition } from "react";
import { logout, markInboxRead } from "@/app/actions/session";
import { Icon, type IconName } from "@/components/ui/icon";
import { formatDateTime } from "@/lib/time";

export type NavItem = { href: string; label: string; icon: IconName; exact?: boolean };

// ---- Mobile menu: the sidebar slides in over an overlay ----

function setMenuOpen(open: boolean) {
  document.getElementById("appSidebar")?.classList.toggle("is-open", open);
  document.getElementById("appOverlay")?.classList.toggle("is-open", open);
  document.getElementById("appMenuBtn")?.setAttribute("aria-expanded", String(open));
  document.body.style.overflow = open ? "hidden" : "";
}

export function MenuButton() {
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && setMenuOpen(false);
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, []);
  return (
    <button
      className="app-menu-btn"
      id="appMenuBtn"
      aria-label="Open menu"
      aria-expanded="false"
      aria-controls="appSidebar"
      onClick={() => setMenuOpen(!document.getElementById("appSidebar")?.classList.contains("is-open"))}
    >
      <Icon name="menu" />
    </button>
  );
}

export function Overlay() {
  return <div className="app-overlay" id="appOverlay" onClick={() => setMenuOpen(false)} />;
}

export function ShellNav({ label, items, alertOn }: { label: string; items: NavItem[]; alertOn: string | null }) {
  const pathname = usePathname();
  // Following a link closes the mobile menu
  useEffect(() => setMenuOpen(false), [pathname]);
  return (
    <nav className="app-nav" aria-label={label}>
      {items.map((item) => {
        const active = item.exact ? pathname === item.href : pathname === item.href || pathname.startsWith(`${item.href}/`);
        return (
          <Link key={item.href} href={item.href} className={active ? "active" : undefined} aria-current={active ? "page" : undefined}>
            <Icon name={item.icon} />
            {item.label}
            {item.href === alertOn ? <span className="app-nav-alert" title="Not verified yet" /> : null}
          </Link>
        );
      })}
    </nav>
  );
}

export function LogoutButton() {
  const [pending, start] = useTransition();
  return (
    <button type="button" disabled={pending} onClick={() => start(() => logout())}>
      <Icon name="logout" />
      Logout
    </button>
  );
}

/**
 * The inbox and lists are read when a page loads. Someone waiting for a claim
 * or a new donation keeps the page open, so fetch them again every minute and
 * when they come back to the tab. What they typed in a form is kept.
 * It stops after ten idle minutes, so a forgotten tab does not keep the
 * database awake, and catches up at the next touch.
 */
const IDLE_MS = 10 * 60_000;

export function AutoRefresh() {
  const router = useRouter();
  useEffect(() => {
    let active = Date.now();
    const update = () => document.visibilityState === "visible" && router.refresh();
    const timer = setInterval(() => Date.now() - active < IDLE_MS && update(), 60_000);
    const touched = () => {
      if (Date.now() - active >= IDLE_MS) update();
      active = Date.now();
    };
    // Not pointermove or scroll: browsers also fire those by themselves when a page redraws
    const events = ["pointerdown", "keydown", "wheel", "touchstart"] as const;
    for (const e of events) document.addEventListener(e, touched, { passive: true });
    document.addEventListener("visibilitychange", update);
    return () => {
      clearInterval(timer);
      for (const e of events) document.removeEventListener(e, touched);
      document.removeEventListener("visibilitychange", update);
    };
  }, [router]);
  return null;
}

// ---- Notifications ----

type InboxItem = { id: number; message: string; link: string | null; read: boolean; createdAt: string };

export function InboxButton({ items }: { items: InboxItem[] }) {
  const ref = useRef<HTMLDialogElement>(null);
  const [open, setOpen] = useState(false);
  const unread = items.filter((n) => !n.read).length;

  return (
    <>
      <button
        type="button"
        onClick={() => {
          setOpen(true);
          ref.current?.showModal();
          if (unread) void markInboxRead();
        }}
      >
        <Icon name="bell" />
        Notifications
        {unread ? <span className="app-nav-count">{unread}</span> : null}
      </button>
      <dialog className="dialog" ref={ref} onClose={() => setOpen(false)} aria-labelledby="inboxTitle">
        <h2 className="dialog-title" id="inboxTitle">
          Notifications
        </h2>
        {open ? (
          <ul className="inbox">
            {items.length ? (
              items.map((n) => (
                <li key={n.id} className={n.read ? undefined : "is-unread"}>
                  {n.link ? (
                    <Link className="link" href={n.link} onClick={() => ref.current?.close()}>
                      {n.message}
                    </Link>
                  ) : (
                    n.message
                  )}
                  <span className="cell-sub">{formatDateTime(n.createdAt)}</span>
                </li>
              ))
            ) : (
              <li className="muted">Nothing yet.</li>
            )}
          </ul>
        ) : null}
        <form method="dialog" className="dialog-actions">
          <button className="btn btn--solid" autoFocus>
            Close
          </button>
        </form>
      </dialog>
    </>
  );
}
