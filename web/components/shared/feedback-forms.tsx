"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { submitCase, submitFeedback } from "@/app/actions/shared";
import { PillSubmit, useSubmit } from "@/components/ui/form";
import { toast } from "@/components/ui/toast";
import { FEEDBACK_CATEGORIES } from "@/lib/validation";

export function FeedbackForm({ home }: { home: string }) {
  const router = useRouter();
  const [message, setMessage] = useState<{ text: string; ok: boolean } | null>(null);
  const { pending, onSubmit } = useSubmit(submitFeedback, {
    onSuccess: (_, form) => {
      // Show thank you message briefly, then go back to the dashboard
      setMessage({ text: "Thank you for your feedback! Redirecting to dashboard...", ok: true });
      form.reset();
      setTimeout(() => router.push(home), 1200);
    },
    onError: (text) => setMessage({ text, ok: false }),
  });
  return (
    <>
      <form className="panel card" onSubmit={onSubmit}>
        <div className="field-row">
          <div className="field">
            <label htmlFor="category">Category</label>
            <select id="category" name="category" className="input">
              {FEEDBACK_CATEGORIES.map((c) => (
                <option key={c} value={c}>
                  {c}
                </option>
              ))}
            </select>
          </div>
          <div className="field">
            <label htmlFor="rating">Rating (1-5, optional)</label>
            <input type="number" id="rating" name="rating" min="1" max="5" className="input" />
          </div>
        </div>
        <div className="field">
          <label htmlFor="comment">Your Feedback</label>
          <textarea id="comment" name="comment" rows={4} className="input" required maxLength={2000} placeholder="Type your feedback here..." />
        </div>
        <PillSubmit pending={pending}>Submit</PillSubmit>
      </form>
      <div className={`alert${message ? (message.ok ? " alert--success" : " alert--error") : ""}`} role="status" style={{ marginTop: "1rem" }}>
        {message?.text}
      </div>
    </>
  );
}

export function CaseForm({ role }: { role: "donor" | "charity" }) {
  const { pending, onSubmit } = useSubmit(submitCase, {
    onSuccess: ({ message }, form) => {
      toast(message ?? "Report sent.", "success");
      form.reset();
    },
  });
  return (
    <form className="panel card" onSubmit={onSubmit}>
      <div className="card-head">
        <h2 className="card-title">Report a Problem</h2>
      </div>
      <p className="muted" style={{ marginBottom: "1rem" }}>
        For a missed pickup, unsafe food or a problem with {role === "donor" ? "a charity" : "a donor"}. An admin reviews every report and replies below.
      </p>
      <div className="field-row">
        <div className="field">
          <label htmlFor="case-kind">Type</label>
          <select id="case-kind" name="kind" className="input">
            <option value="complaint">Complaint</option>
            {role === "charity" ? <option value="appeal">Appeal a rejected verification</option> : null}
          </select>
        </div>
        <div className="field">
          <label htmlFor="case-offer">Offer ID (optional)</label>
          <input type="number" id="case-offer" name="offerId" min="1" className="input" />
        </div>
      </div>
      <div className="field">
        <label htmlFor="case-description">What happened?</label>
        <textarea id="case-description" name="description" rows={4} className="input" required maxLength={2000} />
      </div>
      <button type="submit" className="btn btn--solid" disabled={pending} aria-busy={pending}>
        Send Report
      </button>
    </form>
  );
}
