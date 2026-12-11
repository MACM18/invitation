"use client";

import { useEffect, useRef, useState } from "react";
import { FiCamera, FiCheck, FiUploadCloud } from "react-icons/fi";
import { optimizeImageUpload } from "@/lib/optimize-browser-image";

export function GuestPhotoShare({ token, guestName, locale }: { token: string; guestName: string; locale: "EN" | "SI" }) {
  const inputRef = useRef<HTMLInputElement>(null);
  const [ready, setReady] = useState(false);
  const [preparing, setPreparing] = useState(true);
  const [busy, setBusy] = useState(false);
  const [status, setStatus] = useState("");
  const [error, setError] = useState("");
  const [uploaderName, setUploaderName] = useState("");
  const [attempt, setAttempt] = useState(0);
  const si = locale === "SI";

  useEffect(() => {
    let cancelled = false;
    fetch("/api/guest-photos/session", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ token }),
    }).then(async (response) => {
      const result = await response.json().catch(() => ({}));
      if (!response.ok) throw new Error(result.error || "Photo sharing could not be prepared.");
      if (!cancelled) setReady(true);
    }).catch((reason: unknown) => {
      if (!cancelled) setError(reason instanceof Error ? reason.message : "Photo sharing could not be prepared.");
    }).finally(() => { if (!cancelled) setPreparing(false); });
    return () => { cancelled = true; };
  }, [token, attempt]);

  async function uploadFiles(files: FileList | null) {
    if (!files?.length || busy) return;
    setBusy(true);
    setError("");
    setStatus("");
    let uploaded = 0;
    const failures: string[] = [];
    for (const file of Array.from(files)) {
      if (!["image/jpeg", "image/png", "image/webp", "image/avif"].includes(file.type) || file.size <= 0 || file.size > 40 * 1024 * 1024) {
        failures.push(si ? "JPG, PNG, WebP හෝ AVIF ඡායාරූපයක් තෝරන්න (40 MB දක්වා)." : `${file.name}: choose a JPG, PNG, WebP or AVIF photo up to 40 MB.`);
        continue;
      }
      try {
        const optimized = await optimizeImageUpload(file);
        const form = new FormData();
        form.set("file", optimized);
        if (uploaderName.trim()) form.set("uploaderName", uploaderName.trim());
        const response = await fetch("/api/guest-photos", { method: "POST", body: form });
        const result = await response.json().catch(() => ({}));
        if (!response.ok) {
          const reference = typeof result.referenceId === "string" ? ` (reference ${result.referenceId})` : "";
          throw new Error(`${result.error || "Upload failed."}${reference}`);
        }
        uploaded += 1;
        setStatus(si ? `ඡායාරූප ${uploaded}ක් බෙදා ගත්තා.` : `${uploaded} ${uploaded === 1 ? "photo" : "photos"} shared.`);
      } catch (reason) {
        failures.push(reason instanceof Error ? `${file.name}: ${reason.message}` : file.name);
      }
    }
    if (failures.length) setError(failures[0] + (failures.length > 1 ? ` (+${failures.length - 1})` : ""));
    if (uploaded > 0 && failures.length === 0) setStatus(si ? `ඡායාරූප ${uploaded}ක් සාර්ථකව බෙදා ගත්තා.` : `${uploaded} ${uploaded === 1 ? "photo" : "photos"} shared successfully.`);
    setBusy(false);
    if (inputRef.current) inputRef.current.value = "";
  }

  return (
    <section className="guest-photo-section reveal-section" id="guest-photos" data-reveal aria-labelledby="guest-photo-title">
      <div className="guest-photo-art" aria-hidden="true"><span><FiCamera /></span><i /><i /><i /></div>
      <div className="guest-photo-copy">
        <p className="eyebrow"><span className="eyebrow-dot" />{si ? "අපගේ මතකයන්" : "Our shared memories"}</p>
        <h2 id="guest-photo-title">{si ? "ඔබගේ මොහොතත් බෙදාගන්න" : "Be part of the memories"}</h2>
        <p>{si ? "අද දිනයේ ගත් ඡායාරූප යුවළ සමඟ බෙදා ගන්න." : "Share the moments you capture with the couple. Your photos will be added to their private wedding collection."}</p>
        <p className="guest-photo-signed-in">{si ? "ආරාධනාව:" : "Sharing as"} <strong>{guestName}</strong></p>
        <label className="guest-photo-name">{si ? "ඔබගේ නම (අත්‍යවශ්‍ය නැත)" : "Your name (optional)"}<input value={uploaderName} maxLength={80} onChange={(event) => setUploaderName(event.target.value)} placeholder={guestName} disabled={!ready || busy} /></label>
        <input ref={inputRef} className="guest-photo-input" type="file" accept="image/jpeg,image/png,image/webp,image/avif" multiple onChange={(event) => void uploadFiles(event.currentTarget.files)} disabled={!ready || busy} aria-label={si ? "ඡායාරූප තෝරන්න" : "Choose photos"} />
        <button className="guest-photo-button" type="button" onClick={() => inputRef.current?.click()} disabled={!ready || busy}>
          {busy ? <><FiUploadCloud aria-hidden />{si ? "බෙදාගනිමින්…" : "Sharing your photos…"}</> : <><FiCamera aria-hidden />{si ? "ඡායාරූප තෝරන්න" : "Choose photos to share"}</>}
        </button>
        <small>{preparing ? (si ? "ආරක්ෂිත සම්බන්ධතාව සකසමින්…" : "Preparing your secure connection…") : si ? "JPG, PNG, WebP හෝ AVIF · බෙදාගැනීමට පෙර ඡායාරූපය සකසයි · 40 MB දක්වා" : "JPG, PNG, WebP or AVIF · optimized on your device before sharing · up to 40 MB before compression · 50 photos per invitation"}</small>
        {status && <p className="guest-photo-status" role="status"><FiCheck aria-hidden />{status}</p>}
        {error && <p className="guest-photo-error" role="alert">{error}</p>}
        {!ready && !preparing && <button className="text-link" type="button" onClick={() => { setError(""); setPreparing(true); setAttempt(value => value + 1); }}>{si ? "නැවත උත්සාහ කරන්න" : "Try connecting again"}</button>}
      </div>
    </section>
  );
}
