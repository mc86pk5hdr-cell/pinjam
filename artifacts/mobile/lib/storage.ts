import * as ImageManipulator from "expo-image-manipulator";

const MAX_SIZE_BYTES = 10 * 1024 * 1024;
const MAX_DIMENSION = 1920;
const ACCEPTED_TYPES = ["image/jpeg", "image/jpg", "image/png", "image/webp"];

const getBase = () =>
  (process.env.EXPO_PUBLIC_API_URL ?? "").replace(/\/+$/, "");

export interface UploadedImage {
  localUri: string;
  objectPath: string;
  isCover: boolean;
  sortOrder: number;
}

export function getImageUrl(objectPath: string): string {
  return `${getBase()}/api/storage${objectPath}`;
}

export function getMimeType(uri: string): string {
  const ext = uri.split(".").pop()?.toLowerCase() ?? "";
  const map: Record<string, string> = {
    jpg: "image/jpeg",
    jpeg: "image/jpeg",
    png: "image/png",
    webp: "image/webp",
  };
  return map[ext] ?? "image/jpeg";
}

export function validateImageFile(
  uri: string,
  fileSize?: number
): { valid: boolean; error?: string } {
  const ext = uri.split(".").pop()?.toLowerCase() ?? "";
  const mime = getMimeType(uri);

  if (!ACCEPTED_TYPES.includes(mime)) {
    return {
      valid: false,
      error: `Unsupported format (.${ext}). Please use JPG, PNG, or WEBP.`,
    };
  }

  if (fileSize && fileSize > MAX_SIZE_BYTES) {
    return { valid: false, error: "Image size cannot exceed 10MB." };
  }

  return { valid: true };
}

/** Compress image to max MAX_DIMENSION px on the longest side, quality 0.85 */
export async function compressImage(localUri: string): Promise<string> {
  const result = await ImageManipulator.manipulateAsync(
    localUri,
    [{ resize: { width: MAX_DIMENSION } }],
    { compress: 0.85, format: ImageManipulator.SaveFormat.JPEG }
  );
  return result.uri;
}

export interface UploadProgress {
  objectPath: string | null;
  error: string | null;
  done: boolean;
}

/**
 * Upload a single image file to GCS via presigned URL.
 * Returns objectPath on success.
 */
export async function uploadImageToStorage(
  localUri: string,
  onProgress?: (pct: number) => void
): Promise<string> {
  const mimeType = getMimeType(localUri);

  // 1. Request presigned URL
  const metaRes = await fetch(`${getBase()}/api/storage/uploads/request-url`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      name: `listing-image-${Date.now()}.jpg`,
      size: 0,
      contentType: mimeType,
    }),
  });

  if (!metaRes.ok) {
    throw new Error("Could not get upload URL. Please try again.");
  }

  const { uploadURL, objectPath } = await metaRes.json();

  // 2. Fetch the file as a blob and upload directly to GCS
  onProgress?.(10);
  const fileRes = await fetch(localUri);
  const blob = await fileRes.blob();
  onProgress?.(40);

  const uploadRes = await fetch(uploadURL, {
    method: "PUT",
    headers: { "Content-Type": mimeType },
    body: blob,
  });

  if (!uploadRes.ok) {
    throw new Error("Upload failed. Please try again.");
  }

  onProgress?.(100);
  return objectPath as string;
}

/**
 * Save image associations for a listing in the database.
 * Requires a valid bearer token matching the listing owner.
 */
export async function saveListingImages(
  listingId: string,
  images: { objectPath: string; sortOrder: number; isCover: boolean }[],
  token: string | null
): Promise<void> {
  const headers: Record<string, string> = { "Content-Type": "application/json" };
  if (token) headers["Authorization"] = `Bearer ${token}`;

  const res = await fetch(`${getBase()}/api/listings/${listingId}/images`, {
    method: "POST",
    headers,
    body: JSON.stringify({ images }),
  });
  if (!res.ok) {
    throw new Error("Could not save listing images.");
  }
}
