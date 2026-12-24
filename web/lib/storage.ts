import "server-only";
import { DeleteObjectsCommand, GetObjectCommand, PutObjectCommand, S3Client } from "@aws-sdk/client-s3";
import { getSignedUrl } from "@aws-sdk/s3-request-presigner";

// Neon Object Storage (S3-compatible). `neon env pull` writes the AWS_* names;
// Vercel reserves those, so production sets the same values as STORAGE_*.
const env = (name: string) => process.env[`STORAGE_${name}`] ?? process.env[`AWS_${name}`];

let client: S3Client | null = null;
function s3() {
  client ??= new S3Client({
    endpoint: env("ENDPOINT_URL_S3"),
    region: env("REGION"),
    credentials: { accessKeyId: env("ACCESS_KEY_ID")!, secretAccessKey: env("SECRET_ACCESS_KEY")! },
    forcePathStyle: true, // required by Neon
  });
  return client;
}

export const VERIFICATION_BUCKET = "verification-docs";

export async function putObject(key: string, body: Uint8Array, contentType: string) {
  await s3().send(new PutObjectCommand({ Bucket: VERIFICATION_BUCKET, Key: key, Body: body, ContentType: contentType }));
}

/** Never throws: it runs after an account is already gone. */
export async function deleteObjects(keys: string[]) {
  try {
    await s3().send(new DeleteObjectsCommand({ Bucket: VERIFICATION_BUCKET, Delete: { Objects: keys.map((Key) => ({ Key })) } }));
  } catch (err) {
    console.error("Failed to delete documents:", err);
  }
}

/** A link that opens a private document for five minutes. */
export function signedDocumentUrl(key: string) {
  return getSignedUrl(s3(), new GetObjectCommand({ Bucket: VERIFICATION_BUCKET, Key: key }), { expiresIn: 300 });
}

// Documents must be images or PDFs, checked by their first bytes, not by the
// name or type the browser claims.
// Two files go up in one request, and Vercel caps a request body at 4.5 MB.
// ponytail: 2 MB each; upload straight to the bucket with presigned PUTs if larger files are needed.
const MAX_BYTES = 2 * 1024 * 1024;
const SIGNATURES: Array<{ type: string; ext: string; bytes: number[] }> = [
  { type: "application/pdf", ext: "pdf", bytes: [0x25, 0x50, 0x44, 0x46] }, // %PDF
  { type: "image/png", ext: "png", bytes: [0x89, 0x50, 0x4e, 0x47] },
  { type: "image/jpeg", ext: "jpg", bytes: [0xff, 0xd8, 0xff] },
];

export type CheckedFile = { bytes: Uint8Array; type: string; ext: string };

/** The file's bytes and real type, or an error message for the user. */
export async function checkDocument(file: unknown, label: string): Promise<CheckedFile | string> {
  if (!(file instanceof File) || file.size === 0) return `Choose a file for ${label}.`;
  if (file.size > MAX_BYTES) return `${label} must be 2 MB or smaller.`;
  const bytes = new Uint8Array(await file.arrayBuffer());
  const match = SIGNATURES.find((s) => s.bytes.every((b, i) => bytes[i] === b));
  if (!match) return `${label} must be a PDF, PNG or JPEG file.`;
  return { bytes, type: match.type, ext: match.ext };
}
