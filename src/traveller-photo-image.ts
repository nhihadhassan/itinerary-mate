import { PHOTO_LIMIT, validPhoto } from "./traveller-photo-model";

export async function makeTravellerPhoto(file: File): Promise<string> {
  if (
    !file.type.startsWith("image/") ||
    file.size === 0 ||
    file.size > 20_000_000
  )
    throw Error("Choose a photo under 20 MB.");
  const url = URL.createObjectURL(file);
  try {
    const image = new Image();
    image.src = url;
    await image.decode();
    const size = Math.min(image.naturalWidth, image.naturalHeight);
    if (!size) throw Error("Invalid image");
    const canvas = document.createElement("canvas");
    const context = canvas.getContext("2d");
    if (!context) throw Error("Photo processing is unavailable.");
    for (const pixels of [160, 128, 96]) {
      canvas.width = canvas.height = pixels;
      context.fillStyle = "#ffffff";
      context.fillRect(0, 0, pixels, pixels);
      context.drawImage(
        image,
        (image.naturalWidth - size) / 2,
        (image.naturalHeight - size) / 2,
        size,
        size,
        0,
        0,
        pixels,
        pixels,
      );
      for (const quality of [0.82, 0.68, 0.52]) {
        const photo = canvas.toDataURL("image/jpeg", quality);
        if (photo.length <= PHOTO_LIMIT && validPhoto(photo)) return photo;
      }
    }
    throw Error("Photo could not be compressed.");
  } catch {
    throw Error("Could not open this photo. Try a JPG, PNG or WebP image.");
  } finally {
    URL.revokeObjectURL(url);
  }
}
