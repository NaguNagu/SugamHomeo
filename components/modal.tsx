"use client";

import { ReactNode, useEffect, useRef } from "react";
import { Icon } from "./icon";

export function Modal({ eyebrow, title, description, onClose, children }: { eyebrow: string; title: string; description?: string; onClose: () => void; children: ReactNode }) {
  const closeRef = useRef(onClose);
  closeRef.current = onClose;
  const cardRef = useRef<HTMLElement>(null);

  useEffect(() => {
    const opener = document.activeElement as HTMLElement | null;
    const card = cardRef.current;
    if (card && !card.contains(document.activeElement)) card.querySelector<HTMLElement>("form input, form select, form textarea")?.focus();
    function onKeyDown(event: KeyboardEvent) {
      if (event.key === "Escape") { closeRef.current(); return; }
      if (event.key !== "Tab" || !card) return;
      const items = card.querySelectorAll<HTMLElement>("button:not([disabled]), input, select, textarea");
      if (!items.length) return;
      const first = items[0];
      const last = items[items.length - 1];
      if (event.shiftKey && document.activeElement === first) { event.preventDefault(); last.focus(); }
      else if (!event.shiftKey && document.activeElement === last) { event.preventDefault(); first.focus(); }
    }
    document.addEventListener("keydown", onKeyDown);
    const overflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => { document.removeEventListener("keydown", onKeyDown); document.body.style.overflow = overflow; opener?.focus?.(); };
  }, []);

  return (
    <div className="modal-backdrop" onMouseDown={(event) => event.target === event.currentTarget && onClose()}>
      <section className="modal-card" role="dialog" aria-modal="true" aria-labelledby="modal-title" ref={cardRef}>
        <button type="button" className="modal-close" onClick={onClose} aria-label="Close"><Icon name="close" /></button>
        <span className="eyebrow">{eyebrow}</span>
        <h2 id="modal-title">{title}</h2>
        {description && <p>{description}</p>}
        {children}
      </section>
    </div>
  );
}
