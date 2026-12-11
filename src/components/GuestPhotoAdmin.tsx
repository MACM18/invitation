"use client";

import Image from "next/image";
import { useCallback, useEffect, useState } from "react";
import { FiRefreshCw } from "react-icons/fi";

type PhotoItem = {
  id: string;
  originalName: string;
  contentType: string;
  fileSize: number;
  uploaderName: string | null;
  createdAt: string;
  guestInvitation: { guestName: string; phone: string | null };
};

function formatBytes(bytes: number) {
  return bytes < 1024 * 1024 ? `${Math.max(1, Math.round(bytes / 1024))} KB` : `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

export function GuestPhotoAdmin({ initialCount }: { initialCount: number }) {
  const [photos, setPhotos] = useState<PhotoItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const fetchPhotos = useCallback(async () => {
    const response = await fetch("/api/admin/guest-photos", { cache: "no-store" });
    const result = await response.json();
    if (!response.ok) throw new Error(result.error || "Guest photos could not be loaded.");
    return result.photos as PhotoItem[];
  }, []);

  const load = useCallback(async () => {
    setLoading(true);
    setError("");
    try { setPhotos(await fetchPhotos()); }
    catch (reason) { setError(reason instanceof Error ? reason.message : "Guest photos could not be loaded."); }
    finally { setLoading(false); }
  }, [fetchPhotos]);

  useEffect(() => {
    let active = true;
    fetchPhotos().then((items) => { if (active) setPhotos(items); }).catch((reason: unknown) => {
      if (active) setError(reason instanceof Error ? reason.message : "Guest photos could not be loaded.");
    }).finally(() => { if (active) setLoading(false); });
    return () => { active = false; };
  }, [fetchPhotos]);

  return (
    <section className="guest-photo-admin">
      <div className="guest-photo-admin-layout">
        <aside className="guest-photo-admin-sidebar">
          <div className="guest-management-heading">
            <div><h2>Photos from your guests</h2><p>Private uploads are linked to each personal invitation and kept in your storage bucket.</p></div>
            <button className="admin-inline-button" type="button" onClick={() => void load()} disabled={loading}><FiRefreshCw aria-hidden /> Refresh</button>
          </div>
          <div className="guest-photo-admin-summary"><strong>{loading ? "…" : photos.length}</strong><span>{photos.length === 1 ? "photo shared" : "photos shared"}{initialCount > photos.length ? ` · ${initialCount} total` : ""}</span></div>
        </aside>
        <div className="guest-photo-admin-content">
          {error && <p className="admin-error" role="alert">{error}</p>}
          {!loading && photos.length === 0 && !error && <div className="guest-empty"><h3>No guest photos yet</h3><p>Photos shared from personal invitation links will appear here.</p></div>}
          <div className="guest-photo-admin-grid">
            {photos.map((photo) => (
              <article className="guest-photo-admin-card" key={photo.id}>
                <a className="guest-photo-admin-image" href={`/api/admin/guest-photos/${photo.id}/file`} target="_blank" rel="noreferrer" aria-label={`Open photo shared by ${photo.guestInvitation.guestName}`}>
                  <Image src={`/api/admin/guest-photos/${photo.id}/file`} alt={`Shared by ${photo.guestInvitation.guestName}`} width={560} height={420} unoptimized />
                </a>
                <div className="guest-photo-admin-details">
                  <strong>{photo.uploaderName || photo.guestInvitation.guestName}</strong>
                  {photo.uploaderName && <span>Invitation: {photo.guestInvitation.guestName}</span>}
                  {photo.guestInvitation.phone && <span>{photo.guestInvitation.phone}</span>}
                  <time dateTime={photo.createdAt}>{new Intl.DateTimeFormat("en", { dateStyle: "medium", timeStyle: "short" }).format(new Date(photo.createdAt))}</time>
                  <small title={photo.originalName}>{photo.originalName} · {formatBytes(photo.fileSize)}</small>
                </div>
              </article>
            ))}
          </div>
        </div>
      </div>
    </section>
  );
}
