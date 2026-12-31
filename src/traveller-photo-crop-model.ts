// Coordinates are the centre of the crop, normalised against the original image.
export type PhotoCrop = { x: number; y: number; zoom: number };
export type PhotoDimensions = { width: number; height: number };

export const initialPhotoCrop: PhotoCrop = { x: 0.5, y: 0.5, zoom: 1 };
export const maximumPhotoZoom = 4;

function clamp(value: number, min: number, max: number) {
  return Math.min(max, Math.max(min, value));
}

export function cropSquare(dimensions: PhotoDimensions, crop: PhotoCrop) {
  const { width, height } = dimensions;
  const zoom = clamp(crop.zoom, 1, maximumPhotoZoom);
  const size = Math.min(width, height) / zoom;
  return {
    x: clamp(crop.x * width - size / 2, 0, width - size),
    y: clamp(crop.y * height - size / 2, 0, height - size),
    size,
  };
}

export function normaliseCrop(
  dimensions: PhotoDimensions,
  crop: PhotoCrop,
): PhotoCrop {
  const square = cropSquare(dimensions, crop);
  return {
    x: (square.x + square.size / 2) / dimensions.width,
    y: (square.y + square.size / 2) / dimensions.height,
    zoom: clamp(crop.zoom, 1, maximumPhotoZoom),
  };
}

// Drag the image in viewport pixels; the selected source rectangle moves in
// the opposite direction. Clamping after every movement avoids blank edges.
export function moveCrop(
  dimensions: PhotoDimensions,
  crop: PhotoCrop,
  dx: number,
  dy: number,
  viewport: number,
): PhotoCrop {
  const square = cropSquare(dimensions, crop);
  return normaliseCrop(dimensions, {
    ...crop,
    x:
      (square.x + square.size / 2 - (dx * square.size) / viewport) /
      dimensions.width,
    y:
      (square.y + square.size / 2 - (dy * square.size) / viewport) /
      dimensions.height,
  });
}

export function zoomCrop(
  dimensions: PhotoDimensions,
  crop: PhotoCrop,
  zoom: number,
  anchor = { x: 0.5, y: 0.5 },
): PhotoCrop {
  const old = cropSquare(dimensions, crop);
  const nextZoom = clamp(zoom, 1, maximumPhotoZoom);
  const size = Math.min(dimensions.width, dimensions.height) / nextZoom;
  return normaliseCrop(dimensions, {
    zoom: nextZoom,
    x:
      (old.x + old.size * anchor.x + size * (0.5 - anchor.x)) /
      dimensions.width,
    y:
      (old.y + old.size * anchor.y + size * (0.5 - anchor.y)) /
      dimensions.height,
  });
}
