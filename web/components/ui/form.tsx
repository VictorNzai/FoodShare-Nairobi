"use client";

import { useTransition, type FormEvent, type ReactNode } from "react";
import type { ActionResult } from "@/lib/action";
import { PillArrow } from "./icon";
import { toast } from "./toast";

/**
 * Submit a form to a Server Action without React resetting the fields, so a
 * rejected form keeps what the person typed. Errors are shown as a toast
 * unless `onError` handles them.
 */
export function useSubmit(
  action: (data: FormData) => Promise<ActionResult>,
  {
    onSuccess,
    onError,
  }: {
    onSuccess?: (result: { ok: true; message?: string }, form: HTMLFormElement) => void;
    onError?: (error: string) => void;
  } = {},
) {
  const [pending, start] = useTransition();
  const onSubmit = (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const form = e.currentTarget;
    const data = new FormData(form);
    start(async () => {
      try {
        const result = await action(data);
        if (!result) return; // the action redirected
        if (result.ok) {
          // Every success is confirmed with a toast; onSuccess only adds follow-up (close a dialog, redirect)
          if (result.message) toast(result.message, "success");
          onSuccess?.(result, form);
        } else if (onError) onError(result.error);
        else toast(result.error, "error");
      } catch (err) {
        // redirect() is delivered as a thrown error and must pass through
        if (err && typeof err === "object" && "digest" in err && String(err.digest).startsWith("NEXT_REDIRECT")) throw err;
        console.error(err);
        const message = "Could not reach the server. Please try again.";
        if (onError) onError(message);
        else toast(message, "error");
      }
    });
  };
  return { pending, onSubmit };
}

/** Run a Server Action from a button (not a form) with the same handling. */
export function useAction() {
  const [pending, start] = useTransition();
  const run = (fn: () => Promise<ActionResult>, onSuccess?: (message?: string) => void) =>
    start(async () => {
      try {
        const result = await fn();
        if (!result) return; // the action redirected
        if (result.ok) {
          if (result.message) toast(result.message, "success");
          onSuccess?.(result.message);
        } else toast(result.error, "error");
      } catch (err) {
        if (err && typeof err === "object" && "digest" in err && String(err.digest).startsWith("NEXT_REDIRECT")) throw err;
        console.error(err);
        toast("Could not reach the server. Please try again.", "error");
      }
    });
  return { pending, run };
}

/** The solid pill submit button with the arrow, as on every main form */
export function PillSubmit({ pending, children, block = true }: { pending: boolean; children: ReactNode; block?: boolean }) {
  return (
    <button type="submit" className={`pill pill--solid${block ? " pill--block" : ""}`} disabled={pending} aria-busy={pending}>
      {children}
      <PillArrow />
    </button>
  );
}
