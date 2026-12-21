"use client";

import { useEffect, useState } from "react";
import { SmallIcon } from "./icon";

// Same markup and timings as showToast() in js/ui.js.
// Call toast("Saved", "success") from any client component.

type Kind = "success" | "error" | "info";
type Item = { id: number; message: string; kind: Kind; leaving: boolean };

const ICONS: Record<Kind, string> = {
  success: "M3.5 8.5l3 3 6-7",
  error: "M8 4v5M8 11.6v.1",
  info: "M8 7.2v4.4M8 4.4v.1",
};

let push: ((message: string, kind: Kind) => void) | null = null;
let dismiss: (id: number) => void = () => {};
let nextId = 1;

export function toast(message: string, kind: Kind = "info") {
  push?.(message, kind);
}

export function Toaster() {
  const [items, setItems] = useState<Item[]>([]);

  useEffect(() => {
    dismiss = (id: number) => {
      setItems((all) => all.map((t) => (t.id === id ? { ...t, leaving: true } : t)));
      setTimeout(() => setItems((all) => all.filter((t) => t.id !== id)), 220);
    };
    push = (message, kind) => {
      const id = nextId++;
      setItems((all) => [...all, { id, message, kind, leaving: false }]);
      setTimeout(() => dismiss(id), kind === "error" ? 7000 : 4500);
    };
    return () => {
      push = null;
    };
  }, []);

  if (!items.length) return null;
  return (
    <div className="toast-region">
      {items.map((t) => (
        <div key={t.id} className={`toast toast--${t.kind}${t.leaving ? " toast--leaving" : ""}`} role={t.kind === "error" ? "alert" : "status"}>
          <span className="toast-icon">
            <SmallIcon d={ICONS[t.kind]} />
          </span>
          <span className="toast-text">{t.message}</span>
          <button
            type="button"
            className="toast-close"
            aria-label="Dismiss"
            onClick={() => dismiss(t.id)}
          >
            <SmallIcon d="M4 4l8 8M12 4l-8 8" />
          </button>
        </div>
      ))}
    </div>
  );
}
