export const API_BASE = "/api";

export function apiUrl(path: string): string {
  return `${API_BASE}${path}`;
}

export function imageUrl(objectPath: string): string {
  return `${API_BASE}/storage${objectPath}`;
}

/**
 * Upload a file to object storage via a presigned URL and return its objectPath.
 * Reused by listing image uploads and message attachments.
 */
export async function uploadFile(
  file: File,
  token: string | null
): Promise<string> {
  const headers: Record<string, string> = { "Content-Type": "application/json" };
  if (token) headers["Authorization"] = `Bearer ${token}`;

  const metaRes = await fetch(apiUrl("/storage/uploads/request-url"), {
    method: "POST",
    headers,
    body: JSON.stringify({
      name: file.name,
      size: file.size,
      contentType: file.type,
    }),
  });
  if (!metaRes.ok) throw new Error("Could not get upload URL");
  const { uploadURL, objectPath } = await metaRes.json();

  const uploadRes = await fetch(uploadURL, {
    method: "PUT",
    headers: { "Content-Type": file.type },
    body: file,
  });
  if (!uploadRes.ok) throw new Error("Upload failed");
  return objectPath as string;
}
