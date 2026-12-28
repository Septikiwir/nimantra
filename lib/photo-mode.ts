export type PhotoMode = "with-photo" | "no-photo";

export function isPhotoMode(value: unknown): value is PhotoMode {
  return value === "with-photo" || value === "no-photo";
}

export function resolvePhotoMode(value: unknown): PhotoMode {
  return isPhotoMode(value) ? value : "with-photo";
}
