"use client";

import { useEffect, useRef, useState, type ReactNode } from "react";

// Promise-based dialogs, as confirmDialog() and formDialog() in js/ui.js.
//   if (await confirmDialog("Ban this user?", { confirmLabel: "Ban", danger: true })) ...
//   const values = await formDialog("Confirm pickup", <>…fields…</>, "Confirm");
// <DialogHost /> is mounted once in the root layout.

type ConfirmOptions = { title?: string; confirmLabel?: string; danger?: boolean };
type Request =
  | { kind: "confirm"; message: string; options: ConfirmOptions; resolve: (ok: boolean) => void }
  | { kind: "form"; title: string; fields: ReactNode; submitLabel: string; resolve: (values: Record<string, string> | null) => void };

let open: ((request: Request) => void) | null = null;

export function confirmDialog(message: string, options: ConfirmOptions = {}): Promise<boolean> {
  return new Promise((resolve) => (open ? open({ kind: "confirm", message, options, resolve }) : resolve(false)));
}

export function formDialog(title: string, fields: ReactNode, submitLabel = "Save"): Promise<Record<string, string> | null> {
  return new Promise((resolve) => (open ? open({ kind: "form", title, fields, submitLabel, resolve }) : resolve(null)));
}

export function DialogHost() {
  const [request, setRequest] = useState<Request | null>(null);
  const ref = useRef<HTMLDialogElement>(null);
  const result = useRef<boolean | Record<string, string> | null>(null);

  useEffect(() => {
    open = (r) => {
      result.current = null;
      setRequest(r);
    };
    return () => {
      open = null;
    };
  }, []);

  useEffect(() => {
    if (request && !ref.current?.open) ref.current?.showModal();
  }, [request]);

  if (!request) return null;

  const onClose = () => {
    if (request.kind === "confirm") request.resolve(result.current === true);
    else request.resolve((result.current as Record<string, string> | null) ?? null);
    setRequest(null);
  };

  if (request.kind === "confirm") {
    const { title = "Are you sure?", confirmLabel = "Confirm", danger = false } = request.options;
    return (
      <dialog className="dialog" ref={ref} onClose={onClose}>
        <h2 className="dialog-title">{title}</h2>
        <p className="dialog-text">{request.message}</p>
        <div className="dialog-actions">
          <button type="button" className="btn btn--quiet" onClick={() => ref.current?.close()}>
            Cancel
          </button>
          <button
            type="button"
            className={`btn ${danger ? "btn--danger" : "btn--solid"}`}
            onClick={() => {
              result.current = true;
              ref.current?.close();
            }}
          >
            {confirmLabel}
          </button>
        </div>
      </dialog>
    );
  }

  return (
    <dialog className="dialog dialog--form" ref={ref} onClose={onClose}>
      <h2 className="dialog-title">{request.title}</h2>
      <form
        onSubmit={(e) => {
          e.preventDefault();
          result.current = Object.fromEntries(new FormData(e.currentTarget)) as Record<string, string>;
          ref.current?.close();
        }}
      >
        {request.fields}
        <div className="dialog-actions">
          <button type="button" className="btn btn--quiet" onClick={() => ref.current?.close()}>
            Cancel
          </button>
          <button type="submit" className="btn btn--solid">
            {request.submitLabel}
          </button>
        </div>
      </form>
    </dialog>
  );
}

/**
 * A <dialog> opened and closed by the `open` prop. onClose is called only when
 * the person closes it (Escape); the browser also fires "close" when the prop
 * changes, and passing that on would cancel a switch from one dialog to the next.
 * The content exists only while open, so a form never shows what was typed for
 * the last thing (such as another offer's pickup code).
 */
export function Modal({
  open: isOpen,
  onClose,
  title,
  className = "dialog",
  children,
}: {
  open: boolean;
  onClose: () => void;
  title: ReactNode;
  className?: string;
  children: ReactNode;
}) {
  const ref = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    const dialog = ref.current;
    if (!dialog) return;
    if (isOpen && !dialog.open) dialog.showModal();
    if (!isOpen && dialog.open) dialog.close();
  }, [isOpen]);
  return (
    <dialog className={className} ref={ref} onClose={() => isOpen && onClose()} aria-label={typeof title === "string" ? title : undefined}>
      <h2 className="dialog-title">{title}</h2>
      {isOpen ? children : null}
    </dialog>
  );
}
