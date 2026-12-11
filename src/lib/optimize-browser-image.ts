const IMAGE_MAX_BYTES = 10 * 1024 * 1024;

/** Convert an upload to full-resolution, high-quality WebP in the visitor's browser. */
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
    if (blob.size > IMAGE_MAX_BYTES) throw new Error("This photo is still larger than 10 MB after high-quality compression.");
    const basename = file.name.replace(/\.[^.]+$/, "") || "wedding-photo";
    return new File([blob], `${basename}.webp`, { type: "image/webp", lastModified: file.lastModified });
  } finally {
    bitmap.close();
  }
}
