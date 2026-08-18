/**
 * Cloud Storage Service — S3-compatible object storage handler.
 * 
 * Handles uploading/downloading media (photos, videos) to cloud storage.
 * Uses @aws-sdk/client-s3 for S3-compatible APIs (AWS, Cloudflare R2, MinIO, etc.)
 */

import {
  S3Client,
  PutObjectCommand,
  GetObjectCommand,
  DeleteObjectCommand,
  type PutObjectCommandInput,
} from '@aws-sdk/client-s3';
import * as FileSystem from 'expo-file-system';

// ─── Configuration ────────────────────────────────────────

export interface CloudStorageConfig {
  region: string;
  endpoint?: string;          // For S3-compatible providers (R2, MinIO)
  bucket: string;
  accessKeyId: string;
  secretAccessKey: string;
}

let s3Client: S3Client | null = null;
let currentConfig: CloudStorageConfig | null = null;

/**
 * Initialize or reconfigure the S3 client.
 */
export function initCloudStorage(config: CloudStorageConfig): void {
  currentConfig = config;
  s3Client = new S3Client({
    region: config.region,
    endpoint: config.endpoint,
    credentials: {
      accessKeyId: config.accessKeyId,
      secretAccessKey: config.secretAccessKey,
    },
    forcePathStyle: !!config.endpoint, // Required for S3-compatible providers
  });
}

// ─── Upload ───────────────────────────────────────────────

export interface UploadResult {
  key: string;
  url: string;
}

/**
 * Upload a local file to cloud storage.
 * 
 * @param localUri  - Local file URI (file:// or content://)
 * @param key       - S3 object key (e.g., "photos/trip-123/img_001.jpg")
 * @param mimeType  - MIME type of the file
 */
export async function uploadFile(
  localUri: string,
  key: string,
  mimeType: string = 'application/octet-stream',
): Promise<UploadResult> {
  if (!s3Client || !currentConfig) {
    throw new Error('Cloud storage not initialized. Call initCloudStorage() first.');
  }

  // Read file as base64 then convert to buffer
  const base64 = await FileSystem.readAsStringAsync(localUri, {
    encoding: FileSystem.EncodingType.Base64,
  });
  const buffer = Uint8Array.from(atob(base64), (c) => c.charCodeAt(0));

  const params: PutObjectCommandInput = {
    Bucket: currentConfig.bucket,
    Key: key,
    Body: buffer,
    ContentType: mimeType,
  };

  await s3Client.send(new PutObjectCommand(params));

  const url = currentConfig.endpoint
    ? `${currentConfig.endpoint}/${currentConfig.bucket}/${key}`
    : `https://${currentConfig.bucket}.s3.${currentConfig.region}.amazonaws.com/${key}`;

  return { key, url };
}

// ─── Download ─────────────────────────────────────────────

/**
 * Download a file from cloud storage to local filesystem.
 * 
 * @param key       - S3 object key
 * @param localPath - Destination path in local filesystem
 */
export async function downloadFile(
  key: string,
  localPath: string,
): Promise<string> {
  if (!s3Client || !currentConfig) {
    throw new Error('Cloud storage not initialized. Call initCloudStorage() first.');
  }

  const response = await s3Client.send(
    new GetObjectCommand({
      Bucket: currentConfig.bucket,
      Key: key,
    }),
  );

  // Stream response body to local file
  if (response.Body) {
    const bytes = await response.Body.transformToByteArray();
    const base64 = btoa(String.fromCharCode(...bytes));
    await FileSystem.writeAsStringAsync(localPath, base64, {
      encoding: FileSystem.EncodingType.Base64,
    });
  }

  return localPath;
}

// ─── Delete ───────────────────────────────────────────────

/**
 * Delete a file from cloud storage.
 */
export async function deleteFile(key: string): Promise<void> {
  if (!s3Client || !currentConfig) {
    throw new Error('Cloud storage not initialized. Call initCloudStorage() first.');
  }

  await s3Client.send(
    new DeleteObjectCommand({
      Bucket: currentConfig.bucket,
      Key: key,
    }),
  );
}
