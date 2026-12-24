/// <reference types="node" />
import { readFileSync } from "node:fs";
import path from "node:path";
import { createContext, runInContext, Script } from "node:vm";
import { describe, expect, it, vi } from "vite-plus/test";

const PUBLIC_DIR = path.resolve(process.cwd(), "public");
const SW_SOURCE = readPublic("sw.js");

const ORIGIN = "https://blunderful.test";
const SW_VERSION = "v1";
const SHELL_CACHE = `blunderful-shell-${SW_VERSION}`;
const STATIC_CACHE = `blunderful-static-${SW_VERSION}`;
const STALE_SHELL_CACHE = "blunderful-shell-v0";
const STALE_STATIC_CACHE = "blunderful-static-v0";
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

const MANIFEST_PATH = "manifest.webmanifest";
const APPLE_TOUCH_ICON_HREF = "/icons/apple-touch-icon.png";
const INDEX_HTML_MANIFEST_LINK = /<link\s+rel="manifest"\s+href="\/manifest\.webmanifest"\s*\/?>/;
const INDEX_HTML_APPLE_TOUCH_LINK =
	/<link\s+rel="apple-touch-icon"\s+href="\/icons\/apple-touch-icon\.png"\s*\/?>/;

const PNG_SIGNATURE = "89504e470d0a1a0a";
const PNG_SIGNATURE_BYTES = 8;
const PNG_WIDTH_OFFSET = 16;
const PNG_HEIGHT_OFFSET = 20;

const THEME_COLOR = "#141412";
const BACKGROUND_COLOR = "#141412";
const APP_NAME = "Blunderful";
const ANY_ICON = "any";
const MASKABLE_ICON = "maskable";
const PNG_TYPE = "image/png";

const HTTP_OK = 200;
const HTTP_MULTIPLE_CHOICES = 300;
const HTTP_NOT_FOUND = 404;
const HTTP_SERVER_ERROR = 500;
const OFFLINE_STATUS = 503;
const OFFLINE_TEXT = "Offline";

const EXPECTED_ICONS: ManifestIcon[] = [
	{
		src: "/icons/icon-192.png",
		sizes: "192x192",
		type: PNG_TYPE,
		purpose: ANY_ICON
	},
	{
		src: "/icons/icon-512.png",
		sizes: "512x512",
		type: PNG_TYPE,
		purpose: ANY_ICON
	},
	{
		src: "/icons/icon-maskable-512.png",
		sizes: "512x512",
		type: PNG_TYPE,
		purpose: MASKABLE_ICON
	}
];

interface ManifestIcon {
	src: string;
	sizes: string;
	type: string;
	purpose: string;
}

interface Manifest {
	name: string;
	short_name: string;
	start_url: string;
	scope: string;
	display: string;
	background_color: string;
	theme_color: string;
	icons: ManifestIcon[];
}

interface PngSize {
	width: number;
	height: number;
}

function publicPath(relativePath: string): string {
	return path.join(PUBLIC_DIR, relativePath);
}

function readPublic(relativePath: string): string {
	return readFileSync(publicPath(relativePath), "utf8");
}

function readPngSize(relativePath: string): PngSize {
	const bytes = readFileSync(publicPath(relativePath));
	expect(bytes.subarray(0, PNG_SIGNATURE_BYTES).toString("hex")).toBe(PNG_SIGNATURE);
	return {
		width: bytes.readUInt32BE(PNG_WIDTH_OFFSET),
		height: bytes.readUInt32BE(PNG_HEIGHT_OFFSET)
	};
}

function expectedSize(sizes: string): PngSize {
	const [width, height] = sizes.split("x").map(Number);
	if (width === undefined || height === undefined) {
		throw new Error(`Invalid icon sizes: ${sizes}`);
	}
	return { width, height };
}

class FakeResponse {
	readonly body: string;
	readonly status: number;
	readonly statusText: string;
	readonly headers: Record<string, string>;
	readonly ok: boolean;
	type: string;

	constructor(
		body = "",
		init: { status?: number; statusText?: string; headers?: Record<string, string> } = {}
	) {
		this.body = body;
		this.status = init.status ?? HTTP_OK;
		this.statusText = init.statusText ?? "";
		this.headers = init.headers ?? {};
		this.ok = this.status >= HTTP_OK && this.status < HTTP_MULTIPLE_CHOICES;
		this.type = "default";
	}

	clone(): FakeResponse {
		const copy = new FakeResponse(this.body, {
			status: this.status,
			statusText: this.statusText,
			headers: { ...this.headers }
		});
		copy.type = this.type;
		return copy;
	}
}

function networkResponse(
	body: string,
	init: { status?: number; type?: string } = {}
): FakeResponse {
	const response = new FakeResponse(body, { status: init.status });
	response.type = init.type ?? "basic";
	return response;
}

interface SwRequest {
	url: string;
	method: string;
	mode: string;
	headers: { has(name: string): boolean };
}

interface FetchEventLike {
	request: SwRequest;
	respondWith(response: Promise<FakeResponse>): void;
}

interface WaitEventLike {
	waitUntil(work: Promise<unknown>): void;
}

interface FetchOutcome {
	responded: boolean;
	response?: FakeResponse;
}

type CacheKey = string | { url: string };

function cacheKeyOf(key: CacheKey): string {
	return typeof key === "string" ? key : key.url;
}

class FakeCache {
	readonly entries = new Map<string, FakeResponse>();

	async addAll(urls: string[]): Promise<void> {
		for (const url of urls) {
			this.entries.set(url, networkResponse(`precached:${url}`));
		}
	}

	async put(key: CacheKey, response: FakeResponse): Promise<void> {
		this.entries.set(cacheKeyOf(key), response);
	}

	async match(key: CacheKey): Promise<FakeResponse | undefined> {
		return this.entries.get(cacheKeyOf(key));
	}
}

function makeRequest(
	url: string,
	init: { method?: string; mode?: string; headers?: string[] } = {}
): SwRequest {
	const headers = new Set((init.headers ?? []).map((name) => name.toLowerCase()));
	return {
		url,
		method: init.method ?? "GET",
		mode: init.mode ?? "cors",
		headers: { has: (name) => headers.has(name.toLowerCase()) }
	};
}

function createServiceWorker() {
	const storedCaches = new Map<string, FakeCache>();
	const fetchRequests: SwRequest[] = [];
	let network: FakeResponse | Error = networkResponse("network");

	const ensureCache = (name: string): FakeCache => {
		let cache = storedCaches.get(name);
		if (!cache) {
			cache = new FakeCache();
			storedCaches.set(name, cache);
		}
		return cache;
	};

	const caches = {
		open: vi.fn<(name: string) => Promise<FakeCache>>(async (name) => ensureCache(name)),
		keys: vi.fn<() => Promise<string[]>>(async () => [...storedCaches.keys()]),
		delete: vi.fn<(name: string) => Promise<boolean>>(async (name) => storedCaches.delete(name))
	};

	const skipWaiting = vi.fn<() => Promise<void>>(async () => undefined);
	const claim = vi.fn<() => Promise<void>>(async () => undefined);
	const listeners = new Map<string, Array<(event: unknown) => void>>();

	const self = {
		location: { origin: ORIGIN },
		skipWaiting,
		clients: { claim },
		addEventListener: (type: string, listener: (event: unknown) => void) => {
			const handlers = listeners.get(type) ?? [];
			handlers.push(listener);
			listeners.set(type, handlers);
		}
	};

	const sandbox: Record<string, unknown> = {
		self,
		caches,
		URL,
		Response: FakeResponse,
		fetch: async (request: SwRequest) => {
			fetchRequests.push(request);
			if (network instanceof Error) {
				throw network;
			}
			return network.clone();
		}
	};
	const context = createContext(sandbox);
	runInContext(SW_SOURCE, context);

	async function runLifecycleEvent(type: string): Promise<void> {
		const waits: Promise<unknown>[] = [];
		const event: WaitEventLike = { waitUntil: (work) => waits.push(work) };
		for (const listener of listeners.get(type) ?? []) {
			listener(event);
		}
		await Promise.all(waits);
	}

	async function dispatchFetch(request: SwRequest): Promise<FetchOutcome> {
		let responsePromise: Promise<FakeResponse> | undefined;
		const event: FetchEventLike = {
			request,
			respondWith: (response) => {
				responsePromise = response;
			}
		};
		for (const listener of listeners.get("fetch") ?? []) {
			listener(event);
		}
		if (!responsePromise) {
			return { responded: false };
		}
		return { responded: true, response: await responsePromise };
	}

	return {
		fetchRequests,
		skipWaiting,
		claim,
		setNetworkResponse(response: FakeResponse) {
			network = response;
		},
		goOffline() {
			network = new Error("offline");
		},
		seedCache(cacheName: string, key: string, response: FakeResponse) {
			ensureCache(cacheName).entries.set(key, response);
		},
		cachedKeys(cacheName: string): string[] {
			return [...(storedCaches.get(cacheName)?.entries.keys() ?? [])];
		},
		cachedEntry(cacheName: string, key: string): FakeResponse | undefined {
			return storedCaches.get(cacheName)?.entries.get(key);
		},
		install: () => runLifecycleEvent("install"),
		activate: () => runLifecycleEvent("activate"),
		dispatchFetch
	};
}

describe("PWA assets", () => {
	it("declares the installable manifest metadata", () => {
		// GIVEN the shipped manifest
		const manifestText = readPublic(MANIFEST_PATH);

		// WHEN it is parsed
		const testSubject: Manifest = JSON.parse(manifestText);

		// THEN the installable fields match the app shell
		expect(testSubject.name).toBe(APP_NAME);
		expect(testSubject.short_name).toBe(APP_NAME);
		expect(testSubject.start_url).toBe("/");
		expect(testSubject.scope).toBe("/");
		expect(testSubject.display).toBe("standalone");
		expect(testSubject.theme_color).toBe(THEME_COLOR);
		expect(testSubject.background_color).toBe(BACKGROUND_COLOR);
	});

	it("lists icon entries that exist as PNGs of the declared size", () => {
		// GIVEN the shipped manifest
		const manifestText = readPublic(MANIFEST_PATH);

		// WHEN it is parsed
		const testSubject: Manifest = JSON.parse(manifestText);

		// THEN every icon is declared and backed by a matching PNG
		expect(testSubject.icons).toEqual(EXPECTED_ICONS);
		for (const icon of EXPECTED_ICONS) {
			expect(readPngSize(icon.src)).toEqual(expectedSize(icon.sizes));
		}
	});

	it("links the manifest and apple touch icon from index.html", () => {
		// GIVEN the shipped entry HTML
		const html = readFileSync(path.join(PUBLIC_DIR, "..", "index.html"), "utf8");

		// WHEN we look for the install links
		const testSubject = {
			manifest: INDEX_HTML_MANIFEST_LINK.test(html),
			appleTouchIcon: INDEX_HTML_APPLE_TOUCH_LINK.test(html)
		};

		// THEN both are present
		expect(testSubject).toEqual({ manifest: true, appleTouchIcon: true });
		expect(html).toContain(APPLE_TOUCH_ICON_HREF);
	});

	it("parses sw.js as valid JavaScript", () => {
		// GIVEN the shipped service worker source
		const source = SW_SOURCE;

		// WHEN the JS engine compiles it
		const compile = () => new Script(source);

		// THEN it parses without syntax errors
		expect(compile).not.toThrow();
	});
});

describe("service worker shell caching", () => {
	it("precaches the shell and skips waiting on install", async () => {
		// GIVEN a freshly loaded service worker
		const testSubject = createServiceWorker();

		// WHEN install runs
		await testSubject.install();

		// THEN the shell cache holds every precache URL and the worker activates eagerly
		expect(testSubject.cachedKeys(SHELL_CACHE)).toEqual(PRECACHE_URLS);
		expect(testSubject.skipWaiting).toHaveBeenCalledTimes(1);
	});

	it("drops stale caches and claims clients on activate", async () => {
		// GIVEN stale and current caches from earlier versions
		const testSubject = createServiceWorker();
		testSubject.seedCache(STALE_SHELL_CACHE, SHELL_URL, networkResponse("old shell"));
		testSubject.seedCache(STALE_STATIC_CACHE, "/app.js", networkResponse("old static"));
		testSubject.seedCache(SHELL_CACHE, SHELL_URL, networkResponse("current shell"));
		testSubject.seedCache(STATIC_CACHE, "/app.js", networkResponse("current static"));

		// WHEN activate runs
		await testSubject.activate();

		// THEN only the current caches remain and clients are claimed
		expect(testSubject.cachedKeys(STALE_SHELL_CACHE)).toEqual([]);
		expect(testSubject.cachedKeys(STALE_STATIC_CACHE)).toEqual([]);
		expect(testSubject.cachedKeys(SHELL_CACHE)).toEqual([SHELL_URL]);
		expect(testSubject.cachedKeys(STATIC_CACHE)).toEqual(["/app.js"]);
		expect(testSubject.claim).toHaveBeenCalledTimes(1);
	});
});

describe("service worker fetch strategy", () => {
	it("caches the network response under the shell cache for navigations", async () => {
		// GIVEN a network shell response
		const testSubject = createServiceWorker();
		testSubject.setNetworkResponse(networkResponse("fresh shell"));
		const request = makeRequest(`${ORIGIN}/dashboard`, { mode: "navigate" });

		// WHEN a navigation request is handled
		const result = await testSubject.dispatchFetch(request);

		// THEN the network response is returned and stored as the shell
		expect(result.responded).toBe(true);
		expect(result.response?.body).toBe("fresh shell");
		expect(testSubject.cachedEntry(SHELL_CACHE, SHELL_URL)?.body).toBe("fresh shell");
	});

	it("falls back to the cached shell when a navigation is offline", async () => {
		// GIVEN a cached shell and no network
		const testSubject = createServiceWorker();
		testSubject.seedCache(SHELL_CACHE, SHELL_URL, networkResponse("cached shell"));
		testSubject.goOffline();
		const request = makeRequest(`${ORIGIN}/learn/openings`, { mode: "navigate" });

		// WHEN the navigation is handled offline
		const result = await testSubject.dispatchFetch(request);

		// THEN the cached shell answers
		expect(result.responded).toBe(true);
		expect(result.response?.body).toBe("cached shell");
	});

	it("answers 503 when a navigation is offline and nothing is cached", async () => {
		// GIVEN no cached shell and no network
		const testSubject = createServiceWorker();
		testSubject.goOffline();
		const request = makeRequest(`${ORIGIN}/`, { mode: "navigate" });

		// WHEN the navigation is handled offline
		const result = await testSubject.dispatchFetch(request);

		// THEN the offline response is returned
		expect(result.response?.status).toBe(OFFLINE_STATUS);
		expect(result.response?.statusText).toBe(OFFLINE_TEXT);
		expect(result.response?.body).toBe(OFFLINE_TEXT);
	});

	it("caches same-origin static responses in the static cache", async () => {
		// GIVEN a same-origin asset request and a network response
		const testSubject = createServiceWorker();
		testSubject.setNetworkResponse(networkResponse("icon bytes"));
		const request = makeRequest(`${ORIGIN}/icons/icon-192.png`);

		// WHEN the asset is fetched
		const result = await testSubject.dispatchFetch(request);

		// THEN the response is returned and stored under the request URL
		expect(result.responded).toBe(true);
		expect(result.response?.body).toBe("icon bytes");
		expect(testSubject.cachedEntry(STATIC_CACHE, request.url)?.body).toBe("icon bytes");
		expect(testSubject.cachedKeys(SHELL_CACHE)).toEqual([]);
	});

	it("falls back to the cached static asset when offline", async () => {
		// GIVEN a cached asset and no network
		const testSubject = createServiceWorker();
		const request = makeRequest(`${ORIGIN}/favicon.svg`);
		testSubject.seedCache(STATIC_CACHE, request.url, networkResponse("cached favicon"));
		testSubject.goOffline();

		// WHEN the asset is requested offline
		const result = await testSubject.dispatchFetch(request);

		// THEN the cached asset answers
		expect(result.response?.body).toBe("cached favicon");
	});

	it("answers 503 for a static asset that misses the cache offline", async () => {
		// GIVEN a cached asset and no network
		const testSubject = createServiceWorker();
		testSubject.seedCache(STATIC_CACHE, `${ORIGIN}/favicon.svg`, networkResponse("cached"));
		testSubject.goOffline();
		const request = makeRequest(`${ORIGIN}/icons/icon-512.png`);

		// WHEN an uncached asset is requested offline
		const result = await testSubject.dispatchFetch(request);

		// THEN the offline response is returned
		expect(result.response?.status).toBe(OFFLINE_STATUS);
		expect(result.response?.body).toBe(OFFLINE_TEXT);
	});

	it.each([
		{ response: networkResponse("missing", { status: HTTP_NOT_FOUND }), label: "404" },
		{ response: networkResponse("boom", { status: HTTP_SERVER_ERROR }), label: "500" },
		{ response: networkResponse("opaque", { type: "cors" }), label: "cors-typed" }
	])("does not cache an unstorable $label response", async ({ response }) => {
		// GIVEN a static request answered with a non-storable response
		const testSubject = createServiceWorker();
		testSubject.setNetworkResponse(response);
		const request = makeRequest(`${ORIGIN}/app.js`);

		// WHEN the request is handled
		const result = await testSubject.dispatchFetch(request);

		// THEN the response is returned but not stored
		expect(result.response).toBeDefined();
		expect(testSubject.cachedKeys(STATIC_CACHE)).toEqual([]);
	});

	it.each([
		{ label: "chess.com proxy path", request: makeRequest(`${ORIGIN}/chesscom/player/erik`) },
		{
			label: "cross-origin request",
			request: makeRequest("https://api.chess.com/pub/player/erik")
		},
		{
			label: "non-GET request",
			request: makeRequest(`${ORIGIN}/api/games`, { method: "POST" })
		},
		{
			label: "range request",
			request: makeRequest(`${ORIGIN}/sounds/move.mp3`, { headers: ["Range"] })
		}
	])("leaves a $label to the network", async ({ request }) => {
		// GIVEN a loaded service worker and a request it must not intercept
		const testSubject = createServiceWorker();

		// WHEN the fetch event fires
		const result = await testSubject.dispatchFetch(request);

		// THEN the worker does not call respondWith or fetch
		expect(result.responded).toBe(false);
		expect(testSubject.fetchRequests).toEqual([]);
	});
});
