"use client";

import { useState } from "react";
import { AreaField } from "@/components/ui/area";
import { DateField } from "@/components/ui/date-field";
import { FOODS, OTHER_FOOD } from "@/lib/foods";
import { FOOD_CATEGORIES, UNITS, WEEKDAYS } from "@/lib/validation";

type Category = (typeof FOOD_CATEGORIES)[number];

/** The food fields shared by "offer to a charity" and "make a donation" */
export function FoodFields({ prefix, today }: { prefix: string; today: string }) {
  const id = (name: string) => `${prefix}-${name}`;
  const [category, setCategory] = useState<Category | "">("");
  const [item, setItem] = useState("");
  const [otherName, setOtherName] = useState("");
  const [details, setDetails] = useState("");
  const isOther = item.trim().toLowerCase() === OTHER_FOOD.toLowerCase();
  return (
    <>
      <div className="field-row">
        <div className="field">
          <label htmlFor={id("category")}>Food Category</label>
          <select
            id={id("category")}
            name="foodType"
            className="input"
            required
            value={category}
            onChange={(e) => {
              setCategory(e.target.value as Category);
              setItem("");
            }}
          >
            <option value="">Select a category</option>
            {FOOD_CATEGORIES.map((c) => (
              <option key={c} value={c}>
                {c}
              </option>
            ))}
          </select>
        </div>
        <div className="field">
          <label htmlFor={id("item")}>Food Item</label>
          {/* Native datalist: type to filter the list, or pick "Other" to name it yourself */}
          <input
            type="text"
            id={id("item")}
            list={id("foods")}
            className="input"
            required
            maxLength={60}
            autoComplete="off"
            disabled={!category}
            placeholder={category ? "Search, e.g. Rice" : "Choose a category first"}
            value={item}
            onChange={(e) => setItem(e.target.value)}
          />
          <datalist id={id("foods")}>
            {(category ? FOODS[category] : []).map((f) => (
              <option key={f} value={f} />
            ))}
            <option value={OTHER_FOOD}>Not listed? Choose this and type it</option>
          </datalist>
        </div>
      </div>
      {isOther ? (
        <div className="field">
          <label htmlFor={id("other")}>Name the Food</label>
          <input type="text" id={id("other")} className="input" required maxLength={60} placeholder="e.g. Cassava crisps" value={otherName} onChange={(e) => setOtherName(e.target.value)} />
        </div>
      ) : null}
      <div className="field">
        <label htmlFor={id("details")}>Details (optional)</label>
        <input type="text" id={id("details")} className="input" maxLength={130} placeholder="e.g. 2 kg packets, brand, condition" value={details} onChange={(e) => setDetails(e.target.value)} />
      </div>
      <input type="hidden" name="description" value={[isOther ? otherName.trim() : item.trim(), details.trim()].filter(Boolean).join(" - ")} />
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
        <AreaField id={id("area")} />
      </div>
      <div className="field">
        <label htmlFor={id("pickup")}>Pickup Address</label>
        <input type="text" id={id("pickup")} name="pickupAddress" className="input" required maxLength={200} placeholder="e.g. 123 Main St, Nairobi" />
        <span className="cell-sub">Charities see the area. The address is shared only with the charity that collects.</span>
      </div>
      <div className="field">
        <label htmlFor={id("notes")}>Additional Notes (optional)</label>
        <textarea id={id("notes")} name="notes" className="input" rows={2} maxLength={1000} placeholder="Any special instructions..." />
      </div>
      <fieldset className="field days">
        <legend>Repeat every week on (optional)</legend>
        {WEEKDAYS.map((name, day) => (
          <label key={name}>
            <input type="checkbox" name="weekdays" value={day} /> {name}
          </label>
        ))}
      </fieldset>
    </>
  );
}
