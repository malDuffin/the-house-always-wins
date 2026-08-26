/** Hostname suitable for absolute og:image / x:game:image URLs. */
export function publicShareHost(hostHeader?: string): string {
  const fromEnv = guard(String(import.meta.env.VITE_PUBLIC_HOSTNAME ?? ""));
  if (fromEnv) return fromEnv;
  if (hostHeader) {
    const fromHeader = guard(hostHeader);
    if (fromHeader) return fromHeader;
  }
  if (typeof window !== "undefined") return guard(window.location.host);
  return "";
}

function guard(hostHeader: string): string {
  const host = String(hostHeader ?? "")
    .split(",")[0]
    .trim()
    .split(":")[0]
    .toLowerCase();
  if (!host || !/^[a-z0-9.-]+$/.test(host) || !host.includes(".")) return "";
  if (/^\d{1,3}(?:\.\d{1,3}){3}$/.test(host)) return "";
  if (
    host === "vercel.app" ||
    host.endsWith(".vercel.app") ||
    host === "vercel.com" ||
    host.endsWith(".vercel.com")
  ) {
    return "";
  }
  return host;
}
