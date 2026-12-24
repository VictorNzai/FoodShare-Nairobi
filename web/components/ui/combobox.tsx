"use client";

import { useEffect, useId, useRef, useState } from "react";

type Props = {
  id: string;
  name?: string;
  options: string[];
  /** Offered whatever was typed, for "not in the list" */
  always?: { value: string; hint: string };
  value: string;
  onChange: (value: string) => void;
  placeholder?: string;
  maxLength?: number;
  disabled?: boolean;
};

/**
 * A text field with suggestions: type to filter, or type something else.
 * Used instead of <datalist>, whose list cannot be styled.
 */
export function Combobox({ id, name, options, always, value, onChange, placeholder, maxLength, disabled }: Props) {
  const [open, setOpen] = useState(false);
  // Show everything when the list is opened on a field that is already filled in
  const [typed, setTyped] = useState(false);
  const [active, setActive] = useState(-1);
  const inputRef = useRef<HTMLInputElement>(null);
  const listRef = useRef<HTMLUListElement>(null);
  const listId = useId();

  const q = typed ? value.trim().toLowerCase() : "";
  const shown = [...options.filter((o) => o.toLowerCase().includes(q)), ...(always ? [always.value] : [])];
  const visible = open && shown.length > 0;

  // A popover sits above dialogs and is not cut off by them; keep it on its field
  useEffect(() => {
    const list = listRef.current;
    if (!visible || !list) return;
    const place = () => {
      const field = inputRef.current!.getBoundingClientRect();
      const below = field.bottom + 6 + list.offsetHeight <= innerHeight || field.top < list.offsetHeight + 6;
      list.style.width = `${field.width}px`;
      list.style.left = `${field.left}px`;
      list.style.top = `${below ? field.bottom + 6 : field.top - 6 - list.offsetHeight}px`;
    };
    list.showPopover?.();
    place();
    addEventListener("resize", place);
    addEventListener("scroll", place, { capture: true, passive: true });
    return () => {
      removeEventListener("resize", place);
      removeEventListener("scroll", place, { capture: true });
    };
  }, [visible, shown.length]);

  useEffect(() => {
    if (active >= 0) listRef.current?.children[active]?.scrollIntoView({ block: "nearest" });
  }, [active]);

  const show = () => {
    setTyped(false);
    setActive(-1);
    setOpen(true);
  };
  const choose = (option: string) => {
    onChange(option);
    setOpen(false);
  };
  const onKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === "ArrowDown" || e.key === "ArrowUp") {
      e.preventDefault();
      if (!visible) return show();
      const step = e.key === "ArrowDown" ? 1 : -1;
      setActive((a) => (a < 0 ? (step > 0 ? 0 : shown.length - 1) : (a + step + shown.length) % shown.length));
    } else if (visible && e.key === "Enter" && active >= 0) {
      e.preventDefault();
      choose(shown[active]);
    } else if (visible && e.key === "Escape") {
      // Close the list, not the dialog around it
      e.preventDefault();
      setOpen(false);
    }
  };

  return (
    <>
      <input
        ref={inputRef}
        type="text"
        id={id}
        name={name}
        className="input input--combo"
        role="combobox"
        aria-expanded={visible}
        aria-controls={listId}
        aria-autocomplete="list"
        aria-activedescendant={visible && active >= 0 ? `${listId}-${active}` : undefined}
        autoComplete="off"
        required
        maxLength={maxLength}
        disabled={disabled}
        placeholder={placeholder}
        value={value}
        onChange={(e) => {
          onChange(e.target.value);
          setTyped(true);
          setActive(-1);
          setOpen(true);
        }}
        onClick={() => (visible ? setOpen(false) : show())}
        onBlur={() => setOpen(false)}
        onKeyDown={onKeyDown}
      />
      {visible ? (
        <ul ref={listRef} id={listId} className="combo-list" role="listbox" aria-label="Suggestions" popover="manual" onPointerDown={(e) => e.preventDefault()} onMouseDown={(e) => e.preventDefault()}>
          {shown.map((option, i) => (
            <li key={`${i}-${option}`} id={`${listId}-${i}`} role="option" aria-selected={option === value} className={i === active ? "is-active" : undefined} onClick={() => choose(option)}>
              {option}
              {always && i === shown.length - 1 ? <span className="cell-sub">{always.hint}</span> : null}
            </li>
          ))}
        </ul>
      ) : null}
    </>
  );
}
