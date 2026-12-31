import { PHOTO_LIMIT, validPhoto } from "./traveller-photo-model";
import { cropSquare, type PhotoCrop } from "./traveller-photo-crop-model";

export async function prepareTravellerPhoto(
  file: File,
): Promise<HTMLImageElement> {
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
    if (!Math.min(image.naturalWidth, image.naturalHeight))
      throw Error("Invalid image");
    return image;
  } catch {
    throw Error("Could not open this photo. Try a JPG, PNG or WebP image.");
  } finally {
    URL.revokeObjectURL(url);
  }
}

export function drawTravellerCrop(
  canvas: HTMLCanvasElement,
  image: HTMLImageElement,
  crop: PhotoCrop,
  pixels: number,
) {
  const square = cropSquare(
    { width: image.naturalWidth, height: image.naturalHeight },
    crop,
  );
  if (canvas.width !== pixels || canvas.height !== pixels)
    canvas.width = canvas.height = pixels;
  const context = canvas.getContext("2d");
  if (!context) throw Error("Photo processing is unavailable.");
  context.fillStyle = "#ffffff";
  context.fillRect(0, 0, pixels, pixels);
  context.drawImage(
    image,
    square.x,
    square.y,
    square.size,
    square.size,
    0,
    0,
    pixels,
    pixels,
  );
}

export function makeTravellerPhoto(
  image: HTMLImageElement,
  crop: PhotoCrop,
): string {
  const canvas = document.createElement("canvas");
  for (const pixels of [160, 128, 96]) {
    drawTravellerCrop(canvas, image, crop, pixels);
    for (const quality of [0.82, 0.68, 0.52]) {
      const photo = canvas.toDataURL("image/jpeg", quality);
      if (photo.length <= PHOTO_LIMIT && validPhoto(photo)) return photo;
    }
  }
  throw Error("Photo could not be compressed. Try another image.");
}
