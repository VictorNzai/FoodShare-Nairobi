"use client";

import { useState } from "react";
import { createDonation } from "@/app/actions/donor";
import { FoodFields } from "@/components/donor/food-fields";
import { PillSubmit, useSubmit } from "@/components/ui/form";

export function DonationForm({ today }: { today: string }) {
  const [message, setMessage] = useState<{ text: string; ok: boolean } | null>(null);
  // Remount the fields after success so the date picker clears too
  const [round, setRound] = useState(0);
  const { pending, onSubmit } = useSubmit(createDonation, {
    onSuccess: ({ message: text }) => {
      setMessage({ text: text ?? "Donation submitted successfully!", ok: true });
      setRound((r) => r + 1);
    },
    onError: (text) => setMessage({ text, ok: false }),
  });
  return (
    <>
      <form key={round} className="panel card" onSubmit={onSubmit}>
        <FoodFields prefix="donation" categoryName="category" today={today} />
        <PillSubmit pending={pending}>Submit Donation</PillSubmit>
      </form>
      <div className={`alert${message ? (message.ok ? " alert--success" : " alert--error") : ""}`} role="status" style={{ marginTop: "1rem" }}>
        {message?.text}
      </div>
    </>
  );
}
