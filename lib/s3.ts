import {
  S3Client,
  PutObjectCommand,
  GetObjectCommand,
  HeadObjectCommand,
} from "@aws-sdk/client-s3";
import { getSignedUrl } from "@aws-sdk/s3-request-presigner";

export const BUCKET = process.env.R2_BUCKET ?? "uploads";

export const s3 = new S3Client({
  endpoint: process.env.AWS_ENDPOINT_URL_S3,
  region: process.env.AWS_REGION ?? "auto",
  credentials: {
    accessKeyId: process.env.AWS_ACCESS_KEY_ID ?? "",
    secretAccessKey: process.env.AWS_SECRET_ACCESS_KEY ?? "",
  },
  forcePathStyle: true,
  // R2 does not support the default flexible checksums on presigned or
  // streaming requests, so only send them when an operation requires them.
  requestChecksumCalculation: "WHEN_REQUIRED",
  responseChecksumValidation: "WHEN_REQUIRED",
});

/** Upload a buffer to the R2 bucket. Returns the object key. */
export async function s3Upload(
  key: string,
  body: Buffer | Uint8Array,
  contentType: string,
  cacheControl?: string,
): Promise<string> {
  const commandInput: any = {
    Bucket: BUCKET,
    Key: key,
    Body: body,
    ContentType: contentType,
  };
  if (cacheControl) {
    commandInput.CacheControl = cacheControl;
  }
  await s3.send(new PutObjectCommand(commandInput));
  return key;
}

/** Create a presigned PUT URL so a browser can upload an object directly to R2. */
export async function s3PresignedPutUrl(
  key: string,
  contentType: string,
  expiresInSeconds = 900,
): Promise<string> {
  return getSignedUrl(
    s3,
    new PutObjectCommand({
      Bucket: BUCKET,
      Key: key,
      ContentType: contentType,
    }),
    { expiresIn: expiresInSeconds }
  );
}

/** Create a presigned GET URL for an object. Valid for 1 hour by default. */
export async function s3PresignedUrl(
  key: string,
  expiresInSeconds = 3600,
  responseContentDisposition?: string,
): Promise<string> {
  return getSignedUrl(
    s3,
    new GetObjectCommand({
      Bucket: BUCKET,
      Key: key,
      ...(responseContentDisposition ? { ResponseContentDisposition: responseContentDisposition } : {}),
    }),
    { expiresIn: expiresInSeconds }
  );
}
