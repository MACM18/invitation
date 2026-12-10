const nonPublicHosts = new Set(["localhost", "0.0.0.0", "127.0.0.1", "::1"]);

function isPublicHost(hostname: string, allowLocal: boolean) {
  const host = hostname.toLowerCase().replace(/^\[|\]$/g, "");
  if (!host || host.endsWith(".local")) return false;
  if (!allowLocal && (!host.includes(".") || host.includes(":"))) return false;
  if (!allowLocal && nonPublicHosts.has(host)) return false;
  if (/^\d{1,3}(?:\.\d{1,3}){3}$/.test(host) && !allowLocal) return false;
  return true;
}

function validHttpUrl(value: string | null | undefined, allowLocal: boolean) {
  if (!value) return null;
  try {
    const url = new URL(value);
    return ["http:", "https:"].includes(url.protocol) && isPublicHost(url.hostname, allowLocal)
      ? url.origin
      : null;
  } catch {
    return null;
  }
}

export function getPublicSiteUrl(request: Request) {
  const allowLocal = process.env.NODE_ENV !== "production";
  const configured = validHttpUrl(process.env.SITE_URL, allowLocal);
  if (configured) return configured;

  const forwardedHost = request.headers.get("x-forwarded-host")?.split(",")[0]?.trim();
  const host = forwardedHost || request.headers.get("host");
  if (host) {
    const forwardedProto = request.headers.get("x-forwarded-proto")?.split(",")[0]?.trim();
    const protocol = forwardedProto === "http" || forwardedProto === "https"
      ? forwardedProto
      : new URL(request.url).protocol.slice(0, -1);
    const forwarded = validHttpUrl(`${protocol}://${host}`, allowLocal);
    if (forwarded) return forwarded;
  }

  return validHttpUrl(request.url, allowLocal);
}
