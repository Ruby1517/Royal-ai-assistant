import {
  DeleteObjectCommand,
  GetObjectCommand,
  HeadObjectCommand,
  PutObjectCommand,
  S3Client,
} from "@aws-sdk/client-s3";
import { getSignedUrl } from "@aws-sdk/s3-request-presigner";
import { env } from "../../config/env";

export const s3Client = new S3Client({
  region: env.AWS_REGION,
  credentials: {
    accessKeyId: env.AWS_ACCESS_KEY_ID,
    secretAccessKey: env.AWS_SECRET_ACCESS_KEY,
  },
});

export function assertSafeS3ObjectKey(key: string) {
  if (!key.trim() || key.includes("..") || key.includes("\\") || key.startsWith("/")) {
    throw new Error("Invalid S3 object key.");
  }
}

export function buildS3ObjectUrl(key: string) {
  return `https://${env.AWS_S3_BUCKET}.s3.${env.AWS_REGION}.amazonaws.com/${key}`;
}

export async function createPresignedUploadUrl(input: { key: string; contentType: string }) {
  const uploadUrl = await getSignedUrl(
    s3Client,
    new PutObjectCommand({
      Bucket: env.AWS_S3_BUCKET,
      Key: input.key,
      ContentType: input.contentType,
    }),
    {
      expiresIn: env.AWS_S3_PRESIGN_UPLOAD_EXPIRES_SECONDS,
    }
  );

  return {
    uploadUrl,
    expiresInSeconds: env.AWS_S3_PRESIGN_UPLOAD_EXPIRES_SECONDS,
  };
}

export async function createPresignedViewUrl(key: string) {
  assertSafeS3ObjectKey(key);

  return getSignedUrl(
    s3Client,
    new GetObjectCommand({
      Bucket: env.AWS_S3_BUCKET,
      Key: key,
    }),
    {
      expiresIn: env.AWS_S3_PRESIGN_VIEW_EXPIRES_SECONDS,
    }
  );
}

export async function generateSignedReadUrl(input: { key: string; expiresInSeconds?: number }) {
  assertSafeS3ObjectKey(input.key);

  return getSignedUrl(
    s3Client,
    new GetObjectCommand({
      Bucket: env.AWS_S3_BUCKET,
      Key: input.key,
    }),
    {
      expiresIn: input.expiresInSeconds ?? env.AWS_S3_PRESIGN_VIEW_EXPIRES_SECONDS,
    }
  );
}

export function getSignedReadUrlExpiresAt(
  expiresInSeconds = env.AWS_S3_PRESIGN_VIEW_EXPIRES_SECONDS
) {
  return new Date(Date.now() + expiresInSeconds * 1000);
}

export async function headStoredObject(key: string) {
  assertSafeS3ObjectKey(key);

  return s3Client.send(
    new HeadObjectCommand({
      Bucket: env.AWS_S3_BUCKET,
      Key: key,
    })
  );
}

export async function deleteStoredObject(key: string) {
  assertSafeS3ObjectKey(key);

  await s3Client.send(
    new DeleteObjectCommand({
      Bucket: env.AWS_S3_BUCKET,
      Key: key,
    })
  );
}

export async function uploadJsonArtifact(key: string, body: unknown) {
  await s3Client.send(
    new PutObjectCommand({
      Bucket: env.AWS_S3_BUCKET,
      Key: key,
      Body: JSON.stringify(body, null, 2),
      ContentType: "application/json",
    })
  );

  return {
    bucket: env.AWS_S3_BUCKET,
    key,
  };
}
