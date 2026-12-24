"use client";

import { useState } from "react";
import { createOffer } from "@/app/actions/donor";
import { FoodFields } from "@/components/donor/food-fields";
import { PillSubmit, useSubmit } from "@/components/ui/form";

export function DonationForm({ today }: { today: string }) {
  // Remount the fields after success so the date picker clears too
  const [round, setRound] = useState(0);
  const { pending, onSubmit } = useSubmit(createOffer, {
    onSuccess: () => setRound((r) => r + 1),
  });
  return (
    <form key={round} className="panel card" onSubmit={onSubmit}>
      <FoodFields prefix="donation" today={today} />
      <PillSubmit pending={pending}>Submit Donation</PillSubmit>
    </form>
  );
}
