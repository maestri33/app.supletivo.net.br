export const PRODUCTION_API_HOST = "api.supletivo.net.br";

const LOOPBACK_HOSTS = ["127.0.0.1", "localhost", "[::1]"];

/** True for the production API on any scheme or port, ignoring case and a trailing dot. */
export function isProductionApi(url: URL): boolean {
  return url.hostname.toLowerCase().replace(/\.$/, "") === PRODUCTION_API_HOST;
}

/** True for a backend call made through the app under test: /api/v1 or /media on the app's own origin. */
export function isAppBackendCall(url: URL, appOrigin: string): boolean {
  return url.origin === appOrigin && /^\/(api\/v1|media)\//.test(url.pathname);
}

/** True for an http(s) URL on this machine. */
export function isLoopbackHttpUrl(value: string): boolean {
  let url: URL;
  try {
    url = new URL(value);
  } catch {
    return false;
  }
  return ["http:", "https:"].includes(url.protocol) && LOOPBACK_HOSTS.includes(url.hostname);
}
