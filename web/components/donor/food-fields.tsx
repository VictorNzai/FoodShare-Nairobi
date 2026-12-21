"use client";

import { DateField } from "@/components/ui/date-field";
import { FOOD_CATEGORIES, UNITS } from "@/lib/validation";

/** The food fields shared by "offer to a charity" and "make a donation" */
export function FoodFields({ prefix, categoryName, today }: { prefix: string; categoryName: "foodType" | "category"; today: string }) {
  const id = (name: string) => `${prefix}-${name}`;
  return (
    <>
      <div className="field">
        <label htmlFor={id("category")}>Food Category</label>
        <select id={id("category")} name={categoryName} className="input" required defaultValue="">
          <option value="">Select a category</option>
          {FOOD_CATEGORIES.map((c) => (
            <option key={c} value={c}>
              {c}
            </option>
          ))}
        </select>
      </div>
      <div className="field">
        <label htmlFor={id("description")}>Food Description</label>
        <input type="text" id={id("description")} name="description" className="input" required maxLength={200} placeholder="e.g. Brown rice, 2 loaves of bread" />
      </div>
      <div className="field-row">
        <div className="field">
          <label htmlFor={id("quantity")}>Quantity</label>
          <input type="number" id={id("quantity")} name="quantity" min="0.01" step="any" className="input" required placeholder="e.g. 5" />
        </div>
        <div className="field">
          <label htmlFor={id("unit")}>Unit</label>
          <select id={id("unit")} name="unit" className="input" required>
            {UNITS.map((u) => (
              <option key={u} value={u}>
                {u}
              </option>
            ))}
          </select>
        </div>
      </div>
      <div className="field-row">
        <div className="field">
          <label htmlFor={id("expiry")}>Expiry Date</label>
          <DateField id={id("expiry")} name="expiry" label="Expiry Date" required min={today} />
        </div>
        <div className="field">
          <label htmlFor={id("pickup")}>Pickup Address</label>
          <input type="text" id={id("pickup")} name="pickupAddress" className="input" required maxLength={200} placeholder="e.g. 123 Main St, Nairobi" />
        </div>
      </div>
      <div className="field">
        <label htmlFor={id("notes")}>Additional Notes (optional)</label>
        <textarea id={id("notes")} name="notes" className="input" rows={2} maxLength={1000} placeholder="Any special instructions..." />
      </div>
    </>
  );
}
