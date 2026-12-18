import { S3Client, PutObjectCommand, DeleteObjectCommand, ListObjectsV2Command } from "@aws-sdk/client-s3";
import { NextRequest, NextResponse } from "next/server";

const s3 = new S3Client({
  region: process.env.S3_REGION || "auto",
  endpoint: process.env.S3_ENDPOINT || `https://s3.${process.env.AWS_REGION || "eu-central-1"}.amazonaws.com`,
  credentials: {
    accessKeyId: process.env.S3_ACCESS_KEY_ID || "",
    secretAccessKey: process.env.S3_SECRET_ACCESS_KEY || "",
  },
  forcePathStyle: !process.env.S3_ENDPOINT,
});

const BUCKET = process.env.S3_BUCKET || "carpideck-files";
const PUBLIC_URL = process.env.S3_PUBLIC_URL || `https://${BUCKET}.s3.${process.env.AWS_REGION || "eu-central-1"}.amazonaws.com`;

export async function uploadFile(file: File, key: string, contentType: string): Promise<string> {
  const arrayBuffer = await file.arrayBuffer();
  const body = Buffer.from(arrayBuffer);

  await s3.send(new PutObjectCommand({
    Bucket: BUCKET,
    Key: key,
    Body: body,
    ContentType: contentType,
    ACL: "public-read",
  }));

  const url = PUBLIC_URL + "/" + key;
  return url;
}

export async function deleteFile(key: string): Promise<boolean> {
  try {
    await s3.send(new DeleteObjectCommand({
      Bucket: BUCKET,
      Key: key,
    }));
    return true;
  } catch (error) {
    console.error("Error deleting file:", error);
    return false;
  }
}

export async function getFileUrl(key: string, expiresIn: number = 3600): Promise<string> {
  // Primero intenta URL pública
  const publicUrl = `https://${BUCKET}.s3.${process.env.AWS_REGION || "eu-central-1"}.amazonaws.com/${key}`;
  return publicUrl;
}

export async function listFiles(prefix: string): Promise<string[]> {
  try {
    const response = await s3.send(new ListObjectsV2Command({
      Bucket: BUCKET,
      Prefix: prefix,
    }));

    return response.Contents?.map((obj) => obj.Key || "") || [];
  } catch (error) {
    console.error("Error listing files:", error);
    return [];
  }
}

export const config = {
  api: {
    bodyParser: false,
  },
};