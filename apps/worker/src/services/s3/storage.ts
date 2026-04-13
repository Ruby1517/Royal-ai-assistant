import { GetObjectCommand, S3Client } from "@aws-sdk/client-s3";
import { getSignedUrl } from "@aws-sdk/s3-request-presigner";
import { env } from "../../env";

const s3Client = new S3Client({
  region: env.AWS_REGION,
  credentials: {
    accessKeyId: env.AWS_ACCESS_KEY_ID,
    secretAccessKey: env.AWS_SECRET_ACCESS_KEY,
  },
});

function assertSafeS3ObjectKey(key: string) {
  if (!key.trim() || key.includes("..") || key.includes("\\") || key.startsWith("/")) {
    throw new Error("Invalid S3 object key.");
  }
}

export async function createSignedReadUrl(input: { key: string; expiresInSeconds?: number }) {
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
