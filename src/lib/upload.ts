import { createClient } from "@/lib/supabase/client";

export type StorageBucket = "avatars" | "covers" | "post-media" | "learning-files" | "attachments";

const MAX_FILE_SIZE_BYTES = 25 * 1024 * 1024; // 25 MB

const ALLOWED_MIME_PREFIXES = [
  "image/",
  "video/",
  "application/pdf",
  "application/msword",
  "application/vnd.openxmlformats-officedocument",
  "text/plain",
  "text/markdown",
];

export async function uploadUserFile(
  bucket: StorageBucket,
  userId: string,
  file: File
): Promise<{ url: string; name: string; mime: string }> {
  if (file.size > MAX_FILE_SIZE_BYTES) {
    throw new Error("File is too large. Maximum allowed size is 25 MB.");
  }

  const mimeOk = ALLOWED_MIME_PREFIXES.some((prefix) => file.type.startsWith(prefix));
  if (!mimeOk && file.type !== "") {
    throw new Error("Unsupported file type. Upload images, videos, PDFs, or documents.");
  }

  const cleanName = file.name.replace(/[^a-zA-Z0-9._-]/g, "_");
  const path = `${userId}/${Date.now()}-${cleanName}`;

  const supabase = createClient();
  const { error } = await supabase.storage.from(bucket).upload(path, file, {
    cacheControl: "3600",
    upsert: true,
  });

  if (error) {
    throw new Error(error.message || "File upload failed.");
  }

  const { data } = supabase.storage.from(bucket).getPublicUrl(path);
  return {
    url: data.publicUrl,
    name: file.name,
    mime: file.type || "application/octet-stream",
  };
}
