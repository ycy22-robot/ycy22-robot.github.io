// Cloudflare Pages Function: RFC 9110 HTTP 206 Partial Content byte-range streaming for MP4 assets.
// Cloudflare Pages' default static asset handler returns 200 for Range requests; this worker slices
// byte ranges cleanly so Chrome, Safari/iOS, Firefox, and curl receive proper 206 + Content-Range.

const OPEN_RANGE_CHUNK_BYTES = 2 * 1024 * 1024; // 2 MiB chunks for open-ended Range: bytes=start-

export async function onRequest(context) {
  const { request, env } = context;
  const method = request.method.toUpperCase();
  const url = new URL(request.url);

  if ((method !== "GET" && method !== "HEAD") || !url.pathname.toLowerCase().endsWith(".mp4")) {
    return context.next();
  }

  // Always fetch the full underlying static asset without forwarding Range (ASSETS ignores Range).
  const assetResp = await env.ASSETS.fetch(new Request(url.toString(), { method: "GET" }));
  if (!assetResp.ok) {
    return assetResp;
  }

  const baseHeaders = new Headers();
  baseHeaders.set("Content-Type", "video/mp4");
  baseHeaders.set("Accept-Ranges", "bytes");
  baseHeaders.set("Cache-Control", "public, max-age=86400");
  baseHeaders.set("X-Content-Type-Options", "nosniff");
  const etag = assetResp.headers.get("etag");
  if (etag) baseHeaders.set("ETag", etag);

  const rangeHeader = request.headers.get("Range");

  // Non-Range request: stream directly without extra buffering.
  if (!rangeHeader) {
    const contentLength = assetResp.headers.get("content-length");
    if (contentLength) baseHeaders.set("Content-Length", contentLength);
    if (method === "HEAD") {
      try { await assetResp.body?.cancel(); } catch (_) {}
      return new Response(null, { status: 200, headers: baseHeaders });
    }
    return new Response(assetResp.body, { status: 200, headers: baseHeaders });
  }

  // Parse single byte range: bytes=start-end, bytes=start-, or bytes=-suffix
  const match = /^bytes=(\d*)-(\d*)$/i.exec(rangeHeader.trim());
  const buf = await assetResp.arrayBuffer();
  const total = buf.byteLength;

  if (!match || total === 0) {
    baseHeaders.set("Content-Length", String(total));
    return new Response(method === "HEAD" ? null : buf, { status: 200, headers: baseHeaders });
  }

  const startStr = match[1];
  const endStr = match[2];
  let start;
  let end;

  if (startStr === "" && endStr !== "") {
    const suffix = Number.parseInt(endStr, 10);
    if (!Number.isFinite(suffix) || suffix <= 0) {
      baseHeaders.set("Content-Range", `bytes */${total}`);
      return new Response(null, { status: 416, headers: baseHeaders });
    }
    start = Math.max(0, total - suffix);
    end = total - 1;
  } else {
    start = startStr === "" ? 0 : Number.parseInt(startStr, 10);
    if (endStr === "") {
      // Open-ended range (e.g., Range: bytes=0-): serve a 2 MiB slice so playback & seeking start instantly.
      end = Math.min(total - 1, start + OPEN_RANGE_CHUNK_BYTES - 1);
    } else {
      end = Math.min(total - 1, Number.parseInt(endStr, 10));
    }
  }

  if (!Number.isFinite(start) || !Number.isFinite(end) || start < 0 || start >= total || start > end) {
    baseHeaders.set("Content-Range", `bytes */${total}`);
    return new Response(null, { status: 416, headers: baseHeaders });
  }

  const chunk = buf.slice(start, end + 1);
  baseHeaders.set("Content-Range", `bytes ${start}-${end}/${total}`);
  baseHeaders.set("Content-Length", String(chunk.byteLength));

  return new Response(method === "HEAD" ? null : chunk, {
    status: 206,
    headers: baseHeaders,
  });
}
