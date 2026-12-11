import "server-only";
import { randomUUID } from "node:crypto";
import { PutObjectCommand, S3Client } from "@aws-sdk/client-s3";
import { buildPhotoKey, type PhotoMime } from "@/lib/storage/photo-rules";

// Neon Object Storage is S3-compatible and only supports path-style addressing.
// Credentials and the endpoint are read from the server environment and never reach the browser.
// The client is created on first use, so the build works without these variables.
let client: S3Client | null = null;

function getClient(): S3Client {
  if (client) return client;
  const accessKeyId = process.env.AWS_ACCESS_KEY_ID;
  const secretAccessKey = process.env.AWS_SECRET_ACCESS_KEY;
  const endpoint = process.env.AWS_ENDPOINT_URL_S3;
  const region = process.env.AWS_REGION;
  if (!accessKeyId || !secretAccessKey || !endpoint || !region) {
    throw new Error(
      "Photo storage is not configured. Set AWS_ACCESS_KEY_ID, AWS_SECRET_ACCESS_KEY, AWS_ENDPOINT_URL_S3 and AWS_REGION (see .env.example).",
    );
  }
  client = new S3Client({
    region,
    endpoint,
    credentials: { accessKeyId, secretAccessKey },
    forcePathStyle: true,
    requestChecksumCalculation: "WHEN_REQUIRED",
  });
  return client;
}

function getBucket(): string {
  const bucket = process.env.PHOTO_BUCKET;
  if (!bucket) {
    throw new Error(
      "PHOTO_BUCKET is not set. Add the bucket name to .env.local (see .env.example).",
    );
  }
  return bucket;
}

// Stores an already-validated image and returns its object key. The key is what gets saved
// in task_completions.photo_path.
export async function storeCompletionPhoto(
  profileId: string,
  bytes: Uint8Array,
  mime: PhotoMime,
): Promise<string> {
  const key = buildPhotoKey(profileId, randomUUID(), mime);
  await getClient().send(
    new PutObjectCommand({
      Bucket: getBucket(),
      Key: key,
      Body: bytes,
      ContentType: mime,
      CacheControl: "private, max-age=31536000, immutable",
    }),
  );
  return key;
}
