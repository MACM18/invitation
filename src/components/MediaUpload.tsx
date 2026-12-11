"use client";

import { useState } from "react";
import { optimizeImageUpload } from "@/lib/optimize-browser-image";

export function MediaUpload({
  type,
  onUploaded,
  videoRequirements,
}: {
  type: "image" | "audio" | "video";
  onUploaded: (objectKey: string) => void;
  videoRequirements?: { minWidth: number; minHeight: number; aspectRatio: number; aspectLabel: string; minAverageBitrateMbps: number };
}) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  function readVideoMetadata(file: File) {
    return new Promise<{ width: number; height: number; duration: number }>((resolve, reject) => {
      const video = document.createElement("video");
      const objectUrl = URL.createObjectURL(file);
      const cleanup = () => {
        video.onloadedmetadata = null;
        video.onerror = null;
        URL.revokeObjectURL(objectUrl);
        video.removeAttribute("src");
        video.load();
      };
      video.preload = "metadata";
      video.onloadedmetadata = () => {
        const metadata = { width: video.videoWidth, height: video.videoHeight, duration: video.duration };
        cleanup();
        resolve(metadata);
      };
      video.onerror = () => {
        cleanup();
        reject(new Error("The video's dimensions could not be read. Choose a valid MP4 and try again."));
      };
      video.src = objectUrl;
    });
  }

  async function upload(event: React.ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0];
    if (!file) return;
    setBusy(true);
    setError("");
    const form = new FormData();
    form.set("type", type);
    try {
      if (type === "video" && videoRequirements) {
        const metadata = await readVideoMetadata(file);
        const aspectRatio = metadata.width / metadata.height;
        if (metadata.width < videoRequirements.minWidth || metadata.height < videoRequirements.minHeight || Math.abs(aspectRatio - videoRequirements.aspectRatio) > 0.02) {
          throw new Error(`Choose a ${videoRequirements.aspectLabel} video at least ${videoRequirements.minWidth}×${videoRequirements.minHeight}.`);
        }
        const averageBitrateMbps = file.size * 8 / metadata.duration / 1_000_000;
        if (!Number.isFinite(averageBitrateMbps) || averageBitrateMbps < videoRequirements.minAverageBitrateMbps) {
          throw new Error(`Choose a video averaging at least ${videoRequirements.minAverageBitrateMbps} Mbps to preserve desktop quality.`);
        }
      }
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
