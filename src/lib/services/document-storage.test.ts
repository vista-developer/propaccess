import { afterEach, expect, it, vi } from "vitest";
import { downloadDocument } from "./document-storage";

vi.mock("server-only", () => ({}));
const send = vi.hoisted(() => vi.fn());
vi.mock("@aws-sdk/client-s3", () => ({
  S3Client: class { send = send; },
  GetObjectCommand: class { constructor(public input: unknown) {} },
}));
vi.mock("@aws-sdk/s3-request-presigner", () => ({
  getSignedUrl: vi.fn().mockResolvedValue("https://storage.example.test/signed"),
}));

const key = "s3/documents/00000000-0000-4000-8000-000000000001";

afterEach(() => {
  vi.unstubAllEnvs();
  send.mockReset();
});

it("streams private S3 previews through the app without a bucket redirect", async () => {
  vi.stubEnv("DOCUMENT_S3_BUCKET", "private-test");
  vi.stubEnv("DOCUMENT_S3_REGION", "test");
  send.mockResolvedValue({ Body: { transformToWebStream: () => new Blob(["%PDF-1.7"]).stream() } });
  const response = await downloadDocument(key, "sample.pdf", "application/pdf", true);
  expect(response.status).toBe(200);
  expect(response.headers.get("Content-Disposition")).toMatch(/^inline;/);
  expect(response.headers.get("Cache-Control")).toBe("private, no-store");
  expect(response.headers.get("Content-Type")).toBe("application/pdf");
  expect(response.headers.get("X-Content-Type-Options")).toBe("nosniff");
  expect(await response.text()).toBe("%PDF-1.7");
});

it("keeps signed downloads separate from previews", async () => {
  vi.stubEnv("DOCUMENT_S3_BUCKET", "private-test");
  vi.stubEnv("DOCUMENT_S3_REGION", "test");
  const response = await downloadDocument(key, "sample.pdf", "application/pdf");
  expect(response.status).toBe(302);
  expect(response.headers.get("Location")).toBe("https://storage.example.test/signed");
  expect(send).not.toHaveBeenCalled();
});
