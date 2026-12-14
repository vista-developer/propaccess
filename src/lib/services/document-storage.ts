import "server-only";
import { randomUUID } from "node:crypto";
import { mkdir, readFile, unlink, writeFile } from "node:fs/promises";
import { dirname, isAbsolute, relative, resolve, sep } from "node:path";
import { DeleteObjectCommand, GetObjectCommand, PutObjectCommand, S3Client } from "@aws-sdk/client-s3";
import { getSignedUrl } from "@aws-sdk/s3-request-presigner";

type Provider = "local" | "s3";
let s3: S3Client | undefined;

function bucketConfig() {
  const bucket = process.env.DOCUMENT_S3_BUCKET;
  const region = process.env.DOCUMENT_S3_REGION;
  const endpoint = process.env.DOCUMENT_S3_ENDPOINT || undefined;
  if (!bucket || !region) throw new Error("Private document bucket is unconfigured.");
  s3 ??= new S3Client({ region, endpoint, forcePathStyle: !!endpoint });
  return { client: s3, bucket };
}

function backend(storageKey: string): { provider: Provider; key: string } {
  const match = /^(local|s3)\/(documents\/[0-9a-f-]{36})$/.exec(storageKey);
  if (!match) throw new Error("Invalid storage key.");
  return { provider: match[1] as Provider, key: match[2] };
}

function localPath(key: string) {
  const root = resolve(/* turbopackIgnore: true */ process.env.DOCUMENT_STORAGE_ROOT || ".private-documents");
  const fromPublic = relative(resolve("public"), root);
  if (!fromPublic || (!isAbsolute(fromPublic) && fromPublic !== ".." && !fromPublic.startsWith(`..${sep}`))) {
    throw new Error("Document storage must be outside the public directory.");
  }
  return resolve(root, key);
}

export function newStorageKey() {
  const provider = process.env.DOCUMENT_STORAGE || (process.env.NODE_ENV === "production" ? "s3" : "local");
  if (provider !== "local" && provider !== "s3") throw new Error("Invalid document storage provider.");
  return `${provider}/documents/${randomUUID()}`;
}

export async function storeDocument(storageKey: string, content: Uint8Array, mimeType: string) {
  const { provider, key } = backend(storageKey);
  if (provider === "local") {
    const path = localPath(key);
    await mkdir(dirname(path), { recursive: true });
    await writeFile(path, content, { flag: "wx", mode: 0o600 });
    return;
  }
  const { client, bucket } = bucketConfig();
  await client.send(new PutObjectCommand({ Bucket: bucket, Key: key, Body: content, ContentType: mimeType, IfNoneMatch: "*" }));
}

export async function discardStoredDocument(storageKey: string) {
  const { provider, key } = backend(storageKey);
  if (provider === "local") {
    await unlink(localPath(key));
    return;
  }
  const { client, bucket } = bucketConfig();
  await client.send(new DeleteObjectCommand({ Bucket: bucket, Key: key }));
}

export async function downloadDocument(storageKey: string, filename: string, mimeType: string, preview = false) {
  const { provider, key } = backend(storageKey);
  const encodedName = encodeURIComponent(filename).replace(/['()*]/g, (character) => `%${character.charCodeAt(0).toString(16)}`);
  const disposition = `${preview ? "inline" : "attachment"}; filename="document"; filename*=UTF-8''${encodedName}`;
  const headers = { "Cache-Control": "private, no-store", "X-Content-Type-Options": "nosniff" };
  const fileHeaders = { ...headers, "Content-Type": mimeType, "Content-Disposition": disposition };
  if (provider === "local") {
    const content = await readFile(/* turbopackIgnore: true */ localPath(key));
    return new Response(content, { headers: fileHeaders });
  }
  const { client, bucket } = bucketConfig();
  if (preview) {
    // Keep preview fetches same-origin even for private buckets without browser CORS.
    const { Body } = await client.send(new GetObjectCommand({ Bucket: bucket, Key: key }));
    if (!Body) throw new Error("Missing document body.");
    return new Response(Body.transformToWebStream(), { headers: fileHeaders });
  }
  const url = await getSignedUrl(client, new GetObjectCommand({
    Bucket: bucket, Key: key, ResponseContentDisposition: disposition, ResponseContentType: mimeType,
    ResponseCacheControl: "private, no-store",
  }), { expiresIn: 60 });
  return new Response(null, { status: 302, headers: { ...headers, Location: url } });
}
