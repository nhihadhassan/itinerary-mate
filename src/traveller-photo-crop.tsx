import {
  useLayoutEffect,
  useRef,
  type Dispatch,
  type SetStateAction,
  type PointerEvent,
} from "react";
import { Minus, Plus, RotateCcw } from "lucide-react";
import { drawTravellerCrop } from "./traveller-photo-image";
import {
  initialPhotoCrop,
  maximumPhotoZoom,
  moveCrop,
  zoomCrop,
  type PhotoCrop,
} from "./traveller-photo-crop-model";

type Point = { x: number; y: number };
const midpoint = (a: Point, b: Point) => ({
  x: (a.x + b.x) / 2,
  y: (a.y + b.y) / 2,
});
const distance = (a: Point, b: Point) => Math.hypot(a.x - b.x, a.y - b.y);

export function TravellerPhotoCrop({
  image,
  crop,
  setCrop,
  disabled,
}: {
  image: HTMLImageElement;
  crop: PhotoCrop;
  setCrop: Dispatch<SetStateAction<PhotoCrop>>;
  disabled: boolean;
}) {
  const canvas = useRef<HTMLCanvasElement>(null);
  const pointers = useRef(new Map<number, Point>());
  const dimensions = { width: image.naturalWidth, height: image.naturalHeight };

  useLayoutEffect(() => {
    if (canvas.current) drawTravellerCrop(canvas.current, image, crop, 400);
  }, [image, crop]);

  function begin(event: PointerEvent<HTMLDivElement>) {
    if (disabled || (event.pointerType === "mouse" && event.button !== 0))
      return;
    if (pointers.current.size >= 2) return;
    event.currentTarget.setPointerCapture(event.pointerId);
    pointers.current.set(event.pointerId, {
      x: event.clientX,
      y: event.clientY,
    });
  }

  function move(event: PointerEvent<HTMLDivElement>) {
    const previous = pointers.current.get(event.pointerId);
    if (disabled || !previous) return;
    const next = { x: event.clientX, y: event.clientY };
    const other = [...pointers.current.entries()].find(
      ([id]) => id !== event.pointerId,
    )?.[1];
    pointers.current.set(event.pointerId, next);
    const rect = event.currentTarget.getBoundingClientRect();
    if (!rect.width) return;
    if (other) {
      const before = midpoint(previous, other);
      const after = midpoint(next, other);
      const previousDistance = distance(previous, other);
      if (previousDistance < 1) return;
      const ratio = distance(next, other) / previousDistance;
      setCrop((current) =>
        moveCrop(
          dimensions,
          zoomCrop(dimensions, current, current.zoom * ratio, {
            x: (before.x - rect.left) / rect.width,
            y: (before.y - rect.top) / rect.width,
          }),
          after.x - before.x,
          after.y - before.y,
          rect.width,
        ),
      );
    } else {
      setCrop((current) =>
        moveCrop(
          dimensions,
          current,
          next.x - previous.x,
          next.y - previous.y,
          rect.width,
        ),
      );
    }
  }
  function end(event: PointerEvent<HTMLDivElement>) {
    pointers.current.delete(event.pointerId);
  }
  function adjustZoom(value: number) {
    setCrop((current) => zoomCrop(dimensions, current, value));
  }

  return (
    <div className="traveller-crop-editor">
      <div
        className="traveller-crop-frame"
        role="group"
        aria-label="Photo crop"
        aria-describedby="traveller-crop-help"
        tabIndex={disabled ? -1 : 0}
        onPointerDown={begin}
        onPointerMove={move}
        onPointerUp={end}
        onPointerCancel={end}
        onLostPointerCapture={end}
        onKeyDown={(event) => {
          if (disabled) return;
          const step = event.shiftKey ? 24 : 8;
          const position: Record<string, Point> = {
            ArrowLeft: { x: -step, y: 0 },
            ArrowRight: { x: step, y: 0 },
            ArrowUp: { x: 0, y: -step },
            ArrowDown: { x: 0, y: step },
          };
          const delta = position[event.key];
          if (!delta) return;
          const viewport = event.currentTarget.getBoundingClientRect().width;
          if (!viewport) return;
          event.preventDefault();
          setCrop((current) =>
            moveCrop(dimensions, current, delta.x, delta.y, viewport),
          );
        }}
      >
        <canvas
          ref={canvas}
          role="img"
          aria-label="Preview of cropped profile photo"
        />
      </div>
      <p id="traveller-crop-help" className="traveller-crop-help">
        Drag to reposition, pinch or use the zoom slider. Use arrow keys to move
        the photo.
      </p>
      <div className="traveller-crop-controls">
        <div className="traveller-zoom-heading">
          <label htmlFor="traveller-crop-zoom">Zoom</label>
          <output htmlFor="traveller-crop-zoom">
            {Math.round(crop.zoom * 100)}%
          </output>
          <button
            type="button"
            className="blue traveller-crop-reset"
            disabled={disabled}
            onClick={() => setCrop(initialPhotoCrop)}
          >
            <RotateCcw aria-hidden="true" /> Reset crop
          </button>
        </div>
        <div className="traveller-zoom-row">
          <button
            type="button"
            aria-label="Zoom out"
            disabled={disabled || crop.zoom <= 1}
            onClick={() => adjustZoom(crop.zoom - 0.25)}
          >
            <Minus aria-hidden="true" />
          </button>
          <input
            id="traveller-crop-zoom"
            type="range"
            min={1}
            max={maximumPhotoZoom}
            step={0.05}
            aria-valuetext={Math.round(crop.zoom * 100) + "%"}
            value={crop.zoom}
            disabled={disabled}
            onChange={(event) => adjustZoom(Number(event.target.value))}
          />
          <button
            type="button"
            aria-label="Zoom in"
            disabled={disabled || crop.zoom >= maximumPhotoZoom}
            onClick={() => adjustZoom(crop.zoom + 0.25)}
          >
            <Plus aria-hidden="true" />
          </button>
        </div>
      </div>
    </div>
  );
}
