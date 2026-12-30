const LIMIT = 3.5 * 1024 * 1024;

/** Phone photos can be larger than the 4 MB upload limit. Makes a smaller copy, or returns the original if the browser cannot. */
export async function shrinkPhoto(file: File): Promise<File> {
  if (file.size <= LIMIT || typeof createImageBitmap !== "function") return file;
  try {
    const image = await createImageBitmap(file), scale = Math.min(1, 2400 / Math.max(image.width, image.height));
    const canvas = document.createElement("canvas");
    canvas.width = Math.round(image.width * scale); canvas.height = Math.round(image.height * scale);
    canvas.getContext("2d")!.drawImage(image, 0, 0, canvas.width, canvas.height);
    const blob = await new Promise<Blob | null>(resolve => canvas.toBlob(resolve, "image/jpeg", 0.85));
    return blob ? new File([blob], "photo.jpg", { type: "image/jpeg" }) : file;
  } catch { return file; }
}
