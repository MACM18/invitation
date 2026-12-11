import { getUploadImageType, matchesUploadImageSignature } from "@/lib/upload-image-type";

const IMAGE_MAX_BYTES = 10 * 1024 * 1024;

/** Optimize an upload in the visitor's browser and preserve the encoder's actual format. */
export async function optimizeImageUpload(file: File): Promise<File> {
  const bitmap = await createImageBitmap(file);
  try {
    const canvas = document.createElement("canvas");
    canvas.width = bitmap.width;
    canvas.height = bitmap.height;
    const context = canvas.getContext("2d", { alpha: true });
    if (!context) throw new Error("This browser could not prepare the photo.");
    context.drawImage(bitmap, 0, 0);
    const blob = await new Promise<Blob>((resolve, reject) => {
      canvas.toBlob((result) => result ? resolve(result) : reject(new Error("This browser could not compress the photo.")), "image/webp", 0.96);
    });
    const imageType = getUploadImageType(blob.type);
    if (!imageType || !matchesUploadImageSignature(blob.type, new Uint8Array(await blob.slice(0, 16).arrayBuffer()))) {
      throw new Error("This browser could not prepare the photo as a valid JPEG, PNG, or WebP image.");
    }
    if (blob.size > IMAGE_MAX_BYTES) throw new Error("This photo is still larger than 10 MB after compression.");
    const basename = file.name.replace(/\.[^.]+$/, "") || "wedding-photo";
    return new File([blob], `${basename}.${imageType.extension}`, { type: blob.type, lastModified: file.lastModified });
  } finally {
    bitmap.close();
  }
}
