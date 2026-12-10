"use client";

import { useEffect, useRef, type ReactNode } from "react";
import { FiX } from "react-icons/fi";

export function InvitationDialog({ open, onClose, children, title, locale = "EN" }: { locale?: "EN" | "SI"; open: boolean; onClose: () => void; children: ReactNode; title: string }) {
  const ref = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    const dialog = ref.current;
    if (!dialog || !open) return;
    const previous = document.activeElement as HTMLElement | null;
    dialog.showModal();
    return () => { dialog.close(); previous?.focus({ preventScroll: true }); };
  }, [open]);
  return <dialog ref={ref} className="invitation-dialog" aria-labelledby="rsvp-dialog-title" onCancel={(event) => { event.preventDefault(); onClose(); }}>
    <button className="dialog-close" onClick={onClose} aria-label="Close RSVP"><FiX /></button>
    <p className="eyebrow">{locale === "SI" ? "ආදරයෙන් ආරාධනා කරමු" : "With love, we invite you"}</p>
    <h2 id="rsvp-dialog-title">{title}</h2>
    {children}
    <button className="explore-first" onClick={onClose}>{locale === "SI" ? "පළමුව ආරාධනය බලන්න" : "Explore first"}</button>
  </dialog>;
}
