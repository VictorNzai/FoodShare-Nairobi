"use client";

import Link from "next/link";
import { useState } from "react";
import { postFoodNeed } from "@/app/actions/charity";
import { AreaField } from "@/components/ui/area";
import { Combobox } from "@/components/ui/combobox";
import { PillSubmit, useSubmit } from "@/components/ui/form";
import { FOODS } from "@/lib/foods";
import { NEED_UNITS } from "@/lib/validation";

const ALL_FOODS = [...new Set(Object.values(FOODS).flat())].sort();

export function NeedForm({ area }: { area: string }) {
  const [posted, setPosted] = useState(false);
  const [food, setFood] = useState("");
  const { pending, onSubmit } = useSubmit(postFoodNeed, {
    onSuccess: (_, form) => {
      form.reset();
      setFood("");
      setPosted(true);
    },
  });

  if (posted) {
    return (
      <div className="panel card">
        <p className="alert alert--success" style={{ marginBottom: "1rem" }}>
          Food need submitted!
        </p>
        <div className="btn-row">
          <button type="button" className="btn btn--solid" onClick={() => setPosted(false)}>
            Post Another Need
          </button>
          <Link className="btn" href="/charity/requests">
            View Requests
          </Link>
        </div>
      </div>
    );
  }
  return (
    <form className="panel card" onSubmit={onSubmit}>
      <div className="field">
        <label htmlFor="foodItem">Food Item</label>
        <Combobox id="foodItem" name="foodItem" options={ALL_FOODS} maxLength={200} placeholder="Search, e.g. Maize flour, or type your own" value={food} onChange={setFood} />
      </div>
      <div className="field-row">
        <div className="field">
          <label htmlFor="quantity">Quantity</label>
          <input type="number" id="quantity" name="quantity" min="0.01" step="any" className="input" required />
        </div>
        <div className="field">
          <label htmlFor="unit">Unit</label>
          <select id="unit" name="unit" className="input" required>
            {NEED_UNITS.map((u) => (
              <option key={u} value={u}>
                {u === "l" ? "liters" : u}
              </option>
            ))}
          </select>
        </div>
      </div>
      <div className="field-row">
        <div className="field">
          <label htmlFor="pickupLocation">Delivery Address</label>
          <input type="text" id="pickupLocation" name="pickupLocation" className="input" required maxLength={200} />
        </div>
        <AreaField id="need-area" defaultValue={area} />
      </div>
      <div className="field">
        <label>
          <input type="checkbox" id="urgent" name="urgent" /> This need is urgent
        </label>
      </div>
      <div className="field">
        <label htmlFor="notes">Additional Notes</label>
        <textarea id="notes" name="notes" className="input" maxLength={1000} placeholder="Any extra information..." />
      </div>
      <PillSubmit pending={pending}>Submit Need</PillSubmit>
    </form>
  );
}
