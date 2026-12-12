/**
 * Offline support for the published app only. The one place a service worker is registered:
 * never in development, in the Lovable preview or inside an iframe, where a worker would keep
 * serving old pages. `?sw=off` switches it off on any site.
 */
const PREVIEW_LABEL = /^(?:id-preview|preview)(?:-[a-z0-9]+)?--.+$/;
const LOVABLE_HOSTS = [".lovable.app", ".gpt-eng.com", ".gptengineer.run"];
const OFFLINE_PAGES = ["/sos"];

function refused(): boolean {
  if (!import.meta.env.PROD) return true;
  if (window.self !== window.top) return true;
  const host = window.location.hostname.toLowerCase();
  const label = host.split(".")[0] ?? "";
  if (LOVABLE_HOSTS.some((suffix) => host.endsWith(suffix))) {
    if (PREVIEW_LABEL.test(label) || /^project--.+-dev$/.test(label)) return true;
  }
  for (const domain of ["lovableproject.com", "lovableproject-dev.com", "beta.lovable.dev"]) {
    if (host === domain || host.endsWith(`.${domain}`)) return true;
  }
  return new URLSearchParams(window.location.search).get("sw") === "off";
}

async function unregisterAppWorker(): Promise<void> {
  const registrations = await navigator.serviceWorker.getRegistrations();
  for (const registration of registrations) {
    const script =
      registration.active?.scriptURL ?? registration.waiting?.scriptURL ?? registration.installing?.scriptURL;
    if (script && new URL(script).pathname === "/sw.js") await registration.unregister();
  }
}

/** Keeps a copy of the pages that must open with no signal, once the worker is in control. */
async function keepPages(registration: ServiceWorkerRegistration): Promise<void> {
  const cache = await caches.open(`workbox-runtime-${registration.scope}`);
  for (const path of new Set([window.location.pathname, ...OFFLINE_PAGES])) {
    if (await cache.match(path)) continue;
    const response = await fetch(path, { credentials: "same-origin" });
    if (!response.ok) continue;
    // A page reached through a redirect cannot be replayed for a navigation; keep a plain copy.
    const copy = response.redirected
      ? new Response(await response.blob(), { status: response.status, headers: response.headers })
      : response;
    await cache.put(path, copy);
  }
}

export async function registerOfflineSupport(): Promise<void> {
  if (!("serviceWorker" in navigator)) return;
  try {
    if (refused()) {
      await unregisterAppWorker();
      return;
    }
    await navigator.serviceWorker.register("/sw.js");
    await keepPages(await navigator.serviceWorker.ready);
  } catch {
    // Without offline support the app still works online.
  }
}
