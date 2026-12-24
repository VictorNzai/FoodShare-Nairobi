"use client";

import { useState } from "react";
import { createOffer } from "@/app/actions/donor";
import { AreaFilter, inArea } from "@/components/ui/area";
import { FoodFields } from "@/components/donor/food-fields";
import { Modal } from "@/components/ui/dialogs";
import { useSubmit } from "@/components/ui/form";

type Charity = { id: number; name: string; email: string; phone: string | null; reg: string; address: string | null; area: string | null; institutionType: string };

export function CharityCards({ charities, today }: { charities: Charity[]; today: string }) {
  const [selected, setSelected] = useState<Charity | null>(null);
  const [area, setArea] = useState("");
  const [offering, setOffering] = useState(false);
  const [error, setError] = useState("");
  // Remount the form after an offer so every field, the date picker too, starts empty
  const [round, setRound] = useState(0);
  const closeOffer = () => {
    setOffering(false);
    setSelected(null);
  };
  const { pending, onSubmit } = useSubmit(createOffer, {
    onSuccess: () => {
      setRound((r) => r + 1);
      closeOffer();
    },
    onError: setError,
  });

  return (
    <>
      <AreaFilter items={charities} value={area} onChange={setArea} />
      <div className="card-grid">
        {inArea(charities, area).map((c) => (
          <div key={c.id} className="panel card card--stack">
            <h2 className="card-heading">{c.name}</h2>
            <p className="muted">Reg: {c.reg}</p>
            {c.area ? <p className="muted">{c.area}</p> : null}
            <p className="muted">{c.email}</p>
            <p className="muted">{c.phone}</p>
            <div className="card-foot">
              <button type="button" className="btn btn--solid" onClick={() => setSelected(c)}>
                View Details
              </button>
            </div>
          </div>
        ))}
      </div>

      <Modal open={selected !== null && !offering} onClose={() => setSelected(null)} title={selected?.name ?? ""}>
        <dl className="detail-list">
          <dt>Type</dt>
          <dd>{selected?.institutionType}</dd>
          <dt>Email</dt>
          <dd>{selected?.email}</dd>
          <dt>Phone</dt>
          <dd>{selected?.phone || "-"}</dd>
          <dt>Registration No.</dt>
          <dd>{selected?.reg || "-"}</dd>
          <dt>Address</dt>
          <dd>{selected?.address || "-"}</dd>
        </dl>
        <div className="dialog-actions">
          <button type="button" className="btn btn--quiet" onClick={() => setSelected(null)}>
            Close
          </button>
          <button
            type="button"
            className="btn btn--solid"
            onClick={() => {
              // "Donate to this Charity" swaps the details dialog for the offer form
              setError("");
              setOffering(true);
            }}
          >
            Donate to this Charity
          </button>
        </div>
      </Modal>

      <Modal
        open={offering}
        onClose={closeOffer}
        title="Offer Food to Charity"
        className="dialog dialog--form"
      >
        <form key={round} onSubmit={onSubmit}>
          <input type="hidden" name="charityId" value={selected?.id ?? ""} />
          <p className="muted" style={{ marginBottom: "1rem" }}>
            Charity: <strong>{selected?.name}</strong>
          </p>
          <FoodFields prefix="offer" today={today} />
          <div className={`alert${error ? " alert--error" : ""}`} role="alert">
            {error}
          </div>
          <div className="dialog-actions">
            <button type="button" className="btn btn--quiet" onClick={closeOffer}>
              Cancel
            </button>
            <button type="submit" className="btn btn--solid" disabled={pending}>
              Submit Offer
            </button>
          </div>
        </form>
      </Modal>
    </>
  );
}
