import { GetObjectCommand, HeadObjectCommand } from "@aws-sdk/client-s3";
import { NextResponse } from "next/server";
import { isMediaObjectKey } from "@/lib/media";
import { getS3Storage } from "@/lib/s3-storage";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

type RouteContext = { params: Promise<{ key: string[] }> };

function mediaHeaders(metadata: {
  ContentType?: string;
  ContentLength?: number;
  ContentRange?: string;
  ETag?: string;
  LastModified?: Date;
}) {
  const headers = new Headers({
    "content-type": metadata.ContentType || "application/octet-stream",
    "cache-control": "public, max-age=31536000, immutable",
    "content-disposition": "inline",
    "x-content-type-options": "nosniff",
    "accept-ranges": "bytes",
  });
  if (metadata.ContentLength !== undefined) headers.set("content-length", String(metadata.ContentLength));
  if (metadata.ContentRange) headers.set("content-range", metadata.ContentRange);
  if (metadata.ETag) headers.set("etag", metadata.ETag);
  if (metadata.LastModified) headers.set("last-modified", metadata.LastModified.toUTCString());
  return headers;
}

async function getObjectKey(context: RouteContext) {
  const { key } = await context.params;
  const objectKey = key.join("/");
  return isMediaObjectKey(objectKey) ? objectKey : null;
}

export async function HEAD(_request: Request, context: RouteContext) {
  const key = await getObjectKey(context);
  if (!key) return new Response(null, { status: 404 });

  try {
    const { client, bucket } = getS3Storage();
    const result = await client.send(new HeadObjectCommand({ Bucket: bucket, Key: key }));
    return new Response(null, { status: 200, headers: mediaHeaders(result) });
  } catch (error) {
    const status = (error as { $metadata?: { httpStatusCode?: number } }).$metadata?.httpStatusCode;
    if (status === 404 || (error as { name?: string }).name === "NotFound") {
      return new Response(null, { status: 404 });
    }
    console.warn("Private media metadata could not be loaded from object storage.");
    return new Response(null, { status: 502, headers: { "cache-control": "no-store" } });
  }
}

export async function GET(request: Request, context: RouteContext) {
  const key = await getObjectKey(context);
  if (!key) return new Response(null, { status: 404 });
  const range = request.headers.get("range");
  if (range && !/^bytes=(?:\d+-\d*|-\d+)$/.test(range)) {
    return new Response(null, { status: 416, headers: { "accept-ranges": "bytes" } });
  }

  try {
    const { client, bucket } = getS3Storage();
    const result = await client.send(new GetObjectCommand({
      Bucket: bucket,
      Key: key,
      Range: range ?? undefined,
      IfNoneMatch: request.headers.get("if-none-match") ?? undefined,
    }));
    if (!result.Body) return new Response(null, { status: 404 });
    return new Response(result.Body.transformToWebStream(), {
      status: result.ContentRange ? 206 : 200,
      headers: mediaHeaders(result),
    });
  } catch (error) {
    const details = error as { $metadata?: { httpStatusCode?: number }; name?: string };
    if (details.$metadata?.httpStatusCode === 404 || details.name === "NoSuchKey" || details.name === "NotFound") {
      return new Response(null, { status: 404 });
    }
    if (details.$metadata?.httpStatusCode === 304 || details.name === "NotModified") {
      return new Response(null, { status: 304 });
    }
    if (details.$metadata?.httpStatusCode === 416) {
      return new Response(null, { status: 416, headers: { "accept-ranges": "bytes" } });
    }
    console.warn("Private media could not be streamed from object storage.");
    return NextResponse.json({ error: "Media is temporarily unavailable." }, { status: 502 });
  }
}
