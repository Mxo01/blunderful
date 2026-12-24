// Bump VERSION when the caching strategy changes; old caches are dropped on activate.
const VERSION = "v1";
const SHELL_CACHE = `blunderful-shell-${VERSION}`;
const STATIC_CACHE = `blunderful-static-${VERSION}`;
const CURRENT_CACHES = [SHELL_CACHE, STATIC_CACHE];
const SHELL_URL = "/index.html";
const PRECACHE_URLS = [
	SHELL_URL,
	"/manifest.webmanifest",
	"/favicon.svg",
	"/icons/icon-192.png",
	"/icons/icon-512.png",
	"/icons/icon-maskable-512.png",
	"/icons/apple-touch-icon.png"
];
const CHESSCOM_PREFIX = "/chesscom";

self.addEventListener("install", (event) => {
	event.waitUntil(
		caches
			.open(SHELL_CACHE)
			.then((cache) => cache.addAll(PRECACHE_URLS))
			.then(() => self.skipWaiting())
	);
});

self.addEventListener("activate", (event) => {
	event.waitUntil(
		caches
			.keys()
			.then((keys) =>
				Promise.all(
					keys.filter((key) => !CURRENT_CACHES.includes(key)).map((key) => caches.delete(key))
				)
			)
			.then(() => self.clients.claim())
	);
});

function isCacheable(url, request) {
	if (request.method !== "GET") return false;
	if (url.origin !== self.location.origin) return false;
	if (url.pathname.startsWith(CHESSCOM_PREFIX)) return false;
	// Audio elements issue range requests; caching partial content breaks playback.
	if (request.headers.has("range")) return false;
	return true;
}

function isStorable(response) {
	return response.ok && response.type === "basic";
}

function offlineResponse() {
	return new Response("Offline", {
		status: 503,
		statusText: "Offline",
		headers: { "Content-Type": "text/plain; charset=utf-8" }
	});
}

// Network-first keeps the shell and assets fresh after a deploy; the cache is the offline fallback.
async function networkFirst(request, cacheName, cacheKey) {
	const cache = await caches.open(cacheName);
	try {
		const response = await fetch(request);
		if (isStorable(response)) {
			await cache.put(cacheKey, response.clone());
		}
		return response;
	} catch {
		const cached = await cache.match(cacheKey);
		return cached ?? offlineResponse();
	}
}

self.addEventListener("fetch", (event) => {
	const { request } = event;
	const url = new URL(request.url);
	if (!isCacheable(url, request)) return;

	if (request.mode === "navigate") {
		// Every SPA route is served by the same cached shell.
		event.respondWith(networkFirst(request, SHELL_CACHE, SHELL_URL));
		return;
	}

	event.respondWith(networkFirst(request, STATIC_CACHE, request));
});
