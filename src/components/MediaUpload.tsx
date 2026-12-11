"use client";

import { useState } from "react";
import { optimizeImageUpload } from "@/lib/optimize-browser-image";

export function MediaUpload({
  type,
  onUploaded,
}: {
  type: "image" | "audio" | "video";
  onUploaded: (objectKey: string) => void;
}) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  async function upload(event: React.ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0];
    if (!file) return;
    setBusy(true);
    setError("");
    const form = new FormData();
    form.set("type", type);
    try {
      form.set("file", type === "image" ? await optimizeImageUpload(file) : file);
      const response = await fetch("/api/admin/upload", { method: "POST", body: form });
      const result = await response.json();
      if (!response.ok) throw new Error(result.error || "Upload failed.");
      onUploaded(result.objectKey);
    } catch (issue) {
      setError(issue instanceof Error ? issue.message : "Upload failed.");
    } finally {
      setBusy(false);
      event.target.value = "";
    }
  }

  return (
    <span className="media-upload">
      <label className="admin-inline-button">
        {busy ? "Uploading…" : type === "video" ? "Upload MP4" : type === "audio" ? "Upload audio" : "Upload image"}
        <input
          type="file"
          accept={type === "video" ? "video/mp4" : type === "audio" ? "audio/mpeg,audio/mp4,audio/ogg,audio/wav,audio/aac" : "image/jpeg,image/png,image/webp,image/avif"}
          onChange={upload}
          disabled={busy}
        />
      </label>
      {error && <span className="admin-error upload-error">{error}</span>}
    </span>
  );
}
