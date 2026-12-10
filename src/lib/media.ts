export type MediaKind = "image" | "audio" | "video";

const keyPattern = /^wedding\/(image|audio|video)\/([0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12})\.(jpg|png|webp|avif|mp3|m4a|ogg|wav|aac|mp4)$/i;
const imageExtensions = new Set(["jpg", "png", "webp", "avif"]);
const audioExtensions = new Set(["mp3", "m4a", "ogg", "wav", "aac"]);

export function isMediaObjectKey(value: string, expectedKind?: MediaKind) {
  const match = keyPattern.exec(value);
  if (!match || (expectedKind && match[1].toLowerCase() !== expectedKind)) return false;
  const extension = match[3].toLowerCase();
  return match[1].toLowerCase() === "image"
    ? imageExtensions.has(extension)
    : match[1].toLowerCase() === "video" ? extension === "mp4" : audioExtensions.has(extension);
}

export function mediaPath(value: string) {
  if (!isMediaObjectKey(value)) return "";
  return "/api/media/" + value.split("/").map(encodeURIComponent).join("/");
}

export function normalizeStoredMediaKey(value: string | null | undefined, expectedKind: MediaKind) {
  if (!value) return { key: "", needsUpload: false };
  if (isMediaObjectKey(value, expectedKind)) return { key: value, needsUpload: false };

  let legacyPath = "";
  try {
    const pathname = new URL(value).pathname;
    const marker = pathname.lastIndexOf("/wedding/");
    if (marker >= 0) legacyPath = pathname.slice(marker + 1);
  } catch {
    // A raw object key was handled above; other legacy values need re-uploading.
  }

  if (legacyPath && isMediaObjectKey(legacyPath, expectedKind)) {
    return { key: legacyPath, needsUpload: false };
  }
  return { key: "", needsUpload: true };
}
