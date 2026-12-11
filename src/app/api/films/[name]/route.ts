import { stat } from "node:fs/promises";
import { createReadStream } from "node:fs";
import path from "node:path";
import { Readable } from "node:stream";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

type RouteContext = { params: Promise<{ name: string }> };

const filmNames = new Set([
  "opening-portrait",
  "opening-portrait-mobile",
  "opening-landscape",
  "hero-portrait",
  "hero-landscape",
  "hero-landscape-pingpong",
  "hero-portrait-mobile-pingpong",
  "hero-portrait-mobile-lite-pingpong",
  "new-couple-desktop",
  "new-couple-mobile",
]);

async function getFilm(context: RouteContext) {
  const { name } = await context.params;
  if (!filmNames.has(name)) return null;

  const filePath = path.join(process.cwd(), "public", "art", "films", `${name}.mp4`);
  try {
    return { filePath, metadata: await stat(filePath) };
  } catch {
    return null;
  }
}

function headers(etag: string) {
  return new Headers({
    "accept-ranges": "bytes",
    "cache-control": "public, max-age=14400",
    "content-type": "video/mp4",
    "etag": etag,
    "x-content-type-options": "nosniff",
    "content-disposition": "inline",
  });
}

export async function HEAD(_request: Request, context: RouteContext) {
  const film = await getFilm(context);
  if (!film) return new Response(null, { status: 404 });

  const responseHeaders = headers(`W/"${film.metadata.size.toString(16)}-${Math.trunc(film.metadata.mtimeMs).toString(16)}"`);
  responseHeaders.set("content-length", String(film.metadata.size));
  return new Response(null, { headers: responseHeaders });
}

export async function GET(request: Request, context: RouteContext) {
  const film = await getFilm(context);
  if (!film) return new Response(null, { status: 404 });

  const size = film.metadata.size;
  const etag = `W/"${size.toString(16)}-${Math.trunc(film.metadata.mtimeMs).toString(16)}"`;
  const responseHeaders = headers(etag);
  const range = request.headers.get("range");

  if (!range) {
    responseHeaders.set("content-length", String(size));
    const stream = createReadStream(/* turbopackIgnore: true */ film.filePath);
    return new Response(Readable.toWeb(stream) as ReadableStream<Uint8Array>, { headers: responseHeaders });
  }

  const match = /^bytes=(\d*)-(\d*)$/.exec(range);
  if (!match || (!match[1] && !match[2])) {
    responseHeaders.set("content-range", `bytes */${size}`);
    return new Response(null, { status: 416, headers: responseHeaders });
  }

  const requestedStart = match[1] ? Number(match[1]) : null;
  const requestedEnd = match[2] ? Number(match[2]) : null;
  const start = requestedStart === null ? Math.max(0, size - requestedEnd!) : requestedStart;
  const end = requestedStart === null ? size - 1 : Math.min(requestedEnd ?? size - 1, size - 1);

  if (!Number.isSafeInteger(start) || !Number.isSafeInteger(end) || start < 0 || start >= size || end < start) {
    responseHeaders.set("content-range", `bytes */${size}`);
    return new Response(null, { status: 416, headers: responseHeaders });
  }

  responseHeaders.set("content-length", String(end - start + 1));
  responseHeaders.set("content-range", `bytes ${start}-${end}/${size}`);
  const stream = createReadStream(/* turbopackIgnore: true */ film.filePath, { start, end });
  return new Response(Readable.toWeb(stream) as ReadableStream<Uint8Array>, { status: 206, headers: responseHeaders });
}
