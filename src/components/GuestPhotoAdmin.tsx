"use client";

import Image from "next/image";
import { useCallback, useEffect, useState } from "react";
import { FiEye, FiEyeOff, FiRefreshCw, FiRotateCcw, FiTrash2 } from "react-icons/fi";

type PhotoItem = {
  id: string;
  originalName: string;
  contentType: string;
  fileSize: number;
  uploaderName: string | null;
  createdAt: string;
  hiddenAt: string | null;
  deletedAt: string | null;
  guestInvitation: { guestName: string; phone: string | null };
};
type View = "all" | "hidden" | "trash";
const RECOVERY_MS = 30 * 24 * 60 * 60 * 1000;

function formatBytes(bytes: number) {
  return bytes < 1024 * 1024 ? `${Math.max(1, Math.round(bytes / 1024))} KB` : `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

export function GuestPhotoAdmin() {
  const [photos, setPhotos] = useState<PhotoItem[]>([]);
  const [view, setView] = useState<View>("all");
  const [loading, setLoading] = useState(true);
  const [busyId, setBusyId] = useState("");
  const [error, setError] = useState("");
  const [now, setNow] = useState(0);
  const fetchPhotos = useCallback(async () => {
    const response = await fetch(`/api/admin/guest-photos?view=${view}`, { cache: "no-store" });
    const result = await response.json();
    if (!response.ok) throw new Error(result.error || "Guest photos could not be loaded.");
    return result.photos as PhotoItem[];
  }, [view]);

  const load = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      setPhotos(await fetchPhotos());
      setNow(Date.now());
    }
    catch (reason) { setError(reason instanceof Error ? reason.message : "Guest photos could not be loaded."); }
    finally { setLoading(false); }
  }, [fetchPhotos]);

  useEffect(() => {
    let active = true;
    fetchPhotos().then((items) => {
      if (active) {
        setPhotos(items);
        setNow(Date.now());
      }
    }).catch((reason: unknown) => {
      if (active) setError(reason instanceof Error ? reason.message : "Guest photos could not be loaded.");
    }).finally(() => {
      if (active) setLoading(false);
    });
    return () => { active = false; };
  }, [fetchPhotos]);

  async function updatePhoto(photo: PhotoItem, action: "hide" | "show" | "trash" | "restore") {
    if (action === "trash" && !window.confirm(`Move ${photo.originalName} to the 30-day recovery folder?`)) return;
    setBusyId(photo.id);
    setError("");
    try {
      const response = await fetch(`/api/admin/guest-photos/${photo.id}`, {
        method: "PATCH",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ action }),
      });
      const result = await response.json();
      if (!response.ok) throw new Error(result.error || "Photo could not be updated.");
      await load();
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : "Photo could not be updated.");
    } finally {
      setBusyId("");
    }
  }

  function recoveryDays(photo: PhotoItem) {
    if (!photo.deletedAt || !now) return 0;
    return Math.max(0, Math.ceil((new Date(photo.deletedAt).getTime() + RECOVERY_MS - now) / 86400000));
  }

  const viewLabel = view === "trash" ? "Recently deleted" : view === "hidden" ? "Hidden from album" : "All active photos";
  const summaryCount = view === "all" ? photos.filter((photo) => !photo.hiddenAt).length : photos.length;
  return (
    <section className="guest-photo-admin">
      <div className="guest-photo-admin-layout">
        <aside className="guest-photo-admin-sidebar">
          <div className="guest-management-heading">
            <div><h2>Photos from your guests</h2><p>Choose what appears in the public wedding album. Deleted photos can be restored for 30 days.</p></div>
            <button className="admin-inline-button" type="button" onClick={() => void load()} disabled={loading}><FiRefreshCw aria-hidden /> Refresh</button>
          </div>
          <div className="guest-photo-admin-summary"><strong>{loading ? "…" : summaryCount}</strong><span>{view === "trash" ? "in recovery" : view === "hidden" ? "hidden photos" : `${summaryCount === 1 ? "photo" : "photos"} in the album`}</span></div>
          <div className="photo-retention-note"><FiRotateCcw aria-hidden /><span>Trash is kept for 30 days, then permanently removed from storage.</span></div>
        </aside>
        <div className="guest-photo-admin-content">
          <div className="guest-photo-views" role="tablist" aria-label="Photo collection">
            {(["all", "hidden", "trash"] as const).map((item) => (
              <button key={item} role="tab" aria-selected={view === item} className={view === item ? "active" : ""} onClick={() => setView(item)}>
                {item === "all" ? "Active" : item === "hidden" ? "Hidden" : "Recovery"}
              </button>
            ))}
            <span>{viewLabel}</span>
          </div>
          {error && <p className="admin-error" role="alert">{error}</p>}
          {!loading && photos.length === 0 && !error && <div className="guest-empty"><h3>{view === "trash" ? "Nothing in recovery" : view === "hidden" ? "No hidden photos" : "No guest photos yet"}</h3><p>{view === "all" ? "Photos shared from personal invitation links will appear here." : "Photos in this view will appear here."}</p></div>}
          <div className="guest-photo-admin-grid">
            {photos.map((photo) => {
              const isBusy = busyId === photo.id;
              return (
                <article className={`guest-photo-admin-card${photo.hiddenAt ? " is-hidden" : ""}${photo.deletedAt ? " is-trashed" : ""}`} key={photo.id}>
                  <a className="guest-photo-admin-image" href={`/api/admin/guest-photos/${photo.id}/file`} target="_blank" rel="noreferrer" aria-label={`Open photo shared by ${photo.guestInvitation.guestName}`}>
                    <Image src={`/api/admin/guest-photos/${photo.id}/file`} alt={`Shared by ${photo.guestInvitation.guestName}`} width={560} height={420} unoptimized />
                  </a>
                  <div className="guest-photo-admin-details">
                    <strong>{photo.uploaderName || photo.guestInvitation.guestName}</strong>
                    {photo.uploaderName && <span>Invitation: {photo.guestInvitation.guestName}</span>}
                    {photo.guestInvitation.phone && <span>{photo.guestInvitation.phone}</span>}
                    <time dateTime={photo.createdAt}>{new Intl.DateTimeFormat("en", { dateStyle: "medium", timeStyle: "short" }).format(new Date(photo.createdAt))}</time>
                    <small title={photo.originalName}>{photo.originalName} · {formatBytes(photo.fileSize)}</small>
                    {photo.deletedAt && <small className="photo-recovery-days">{recoveryDays(photo)} days left to restore</small>}
                  </div>
                  <div className="guest-photo-actions">
                    {photo.deletedAt ? (
                      <button type="button" onClick={() => void updatePhoto(photo, "restore")} disabled={isBusy || recoveryDays(photo) === 0}><FiRotateCcw aria-hidden /> Restore</button>
                    ) : (
                      <>
                        <button type="button" onClick={() => void updatePhoto(photo, photo.hiddenAt ? "show" : "hide")} disabled={isBusy}>
                          {photo.hiddenAt ? <FiEye aria-hidden /> : <FiEyeOff aria-hidden />}{photo.hiddenAt ? "Show in album" : "Hide from album"}
                        </button>
                        <button className="photo-trash-action" type="button" onClick={() => void updatePhoto(photo, "trash")} disabled={isBusy}><FiTrash2 aria-hidden /> Move to recovery</button>
                      </>
                    )}
                  </div>
                </article>
              );
            })}
          </div>
        </div>
      </div>
    </section>
  );
}
