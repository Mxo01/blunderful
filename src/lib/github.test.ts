import { HttpResponse, http } from "msw";
import { beforeEach, describe, expect, it, vi } from "vite-plus/test";
import { server } from "@/test/server";
import { fetchStars, GITHUB_REPO, GITHUB_REPO_URL, readCachedStars } from "./github";

const API_URL = `https://api.github.com/repos/${GITHUB_REPO}`;
const CACHE_KEY = `blunderful:v1:github:stars:${GITHUB_REPO}`;
const CACHE_TTL_MS = 60 * 60 * 1000;
const NOW = new Date(2026, 5, 15, 12).getTime();
const STARS = 1_234;
const RATE_LIMITED = 403;
const SERVER_ERROR = 500;
const INVALID_JSON = "{not json";
// happy-dom sends a preflight for the cross-origin GitHub api.
const CORS_HEADERS = {
	"Access-Control-Allow-Origin": "*",
	"Access-Control-Allow-Methods": "GET, OPTIONS",
	"Access-Control-Allow-Headers": "*"
};

const freezeClock = () => {
	vi.useFakeTimers({ toFake: ["Date"] });
	vi.setSystemTime(NOW);
};

const seedRaw = (raw: string) => localStorage.setItem(CACHE_KEY, raw);
const seedEntry = (entry: unknown) => seedRaw(JSON.stringify(entry));

beforeEach(() => {
	server.use(
		http.options(API_URL, () => new HttpResponse(null, { status: 204, headers: CORS_HEADERS }))
	);
});

const starsHandler = () =>
	http.get(API_URL, () =>
		HttpResponse.json({ stargazers_count: STARS }, { headers: CORS_HEADERS })
	);

const statusHandler = (status: number) =>
	http.get(API_URL, () => new HttpResponse(null, { status, headers: CORS_HEADERS }));

const rawBodyHandler = (body: string) =>
	http.get(
		API_URL,
		() =>
			new HttpResponse(body, {
				headers: { "Content-Type": "application/json", ...CORS_HEADERS }
			})
	);

const corruptEntries = [
	{ name: "a numeric primitive", raw: "42" },
	{ name: "a null primitive", raw: "null" },
	{ name: "an array", raw: "[]" },
	{ name: "a missing fetchedAt", raw: JSON.stringify({ stars: STARS }) },
	{ name: "a string fetchedAt", raw: JSON.stringify({ fetchedAt: "now", stars: STARS }) },
	{ name: "a missing stars", raw: JSON.stringify({ fetchedAt: NOW }) },
	{ name: "a string stars", raw: JSON.stringify({ fetchedAt: NOW, stars: "12" }) },
	{ name: "a boolean stars", raw: JSON.stringify({ fetchedAt: NOW, stars: true }) },
	{ name: "a fractional stars", raw: JSON.stringify({ fetchedAt: NOW, stars: 1.5 }) },
	{ name: "a negative stars", raw: JSON.stringify({ fetchedAt: NOW, stars: -1 }) }
];

// JSON cannot carry NaN or Infinity, so these shapes are unreachable from real
// storage and have to be injected at the parse boundary.
const nonFiniteEntries = [
	{ name: "a NaN fetchedAt", entry: { fetchedAt: Number.NaN, stars: STARS } },
	{ name: "an infinite fetchedAt", entry: { fetchedAt: Number.POSITIVE_INFINITY, stars: STARS } },
	{ name: "a NaN stars", entry: { fetchedAt: NOW, stars: Number.NaN } },
	{ name: "an infinite stars", entry: { fetchedAt: NOW, stars: Number.POSITIVE_INFINITY } }
];

const badPayloads = [
	{ name: "a numeric primitive body", raw: "42" },
	{ name: "a null body", raw: "null" },
	{ name: "an array body", raw: "[]" },
	{ name: "a missing stargazers_count", raw: JSON.stringify({}) },
	{ name: "a string stargazers_count", raw: JSON.stringify({ stargazers_count: "12" }) },
	{ name: "a boolean stargazers_count", raw: JSON.stringify({ stargazers_count: true }) },
	{ name: "a fractional stargazers_count", raw: JSON.stringify({ stargazers_count: 1.5 }) },
	{ name: "a negative stargazers_count", raw: JSON.stringify({ stargazers_count: -1 }) }
];

describe("github repository constants", () => {
	it("point the public url at the api repository", () => {
		// GIVEN
		const testSubject = GITHUB_REPO;

		// WHEN
		const publicUrl = GITHUB_REPO_URL;

		// THEN
		expect(testSubject).toBe("Mxo01/blunderful");
		expect(publicUrl).toBe(`https://github.com/${testSubject}`);
		expect(API_URL).toBe("https://api.github.com/repos/Mxo01/blunderful");
	});
});

describe("readCachedStars", () => {
	it("returns null when nothing is cached", () => {
		// GIVEN
		freezeClock();
		const testSubject = readCachedStars;

		// WHEN
		const result = testSubject();

		// THEN
		expect(result).toBeNull();
	});

	it.each([
		{ name: "a fresh entry is a hit", ageMs: CACHE_TTL_MS - 1, expected: STARS },
		{ name: "an entry exactly at the ttl is a hit", ageMs: CACHE_TTL_MS, expected: STARS },
		{
			name: "an entry one millisecond past the ttl is a miss",
			ageMs: CACHE_TTL_MS + 1,
			expected: null
		}
	])("$name", ({ ageMs, expected }) => {
		// GIVEN
		freezeClock();
		seedEntry({ fetchedAt: NOW - ageMs, stars: STARS });
		const testSubject = readCachedStars;

		// WHEN
		const result = testSubject();

		// THEN
		expect(result).toBe(expected);
	});

	it("returns null when the cached payload is not valid json", () => {
		// GIVEN
		seedRaw(INVALID_JSON);
		const testSubject = readCachedStars;

		// WHEN
		const result = testSubject();

		// THEN
		expect(result).toBeNull();
	});

	it.each(corruptEntries)("returns null for $name in the cache entry", ({ raw }) => {
		// GIVEN
		seedRaw(raw);
		const testSubject = readCachedStars;

		// WHEN
		const result = testSubject();

		// THEN
		expect(result).toBeNull();
	});

	it.each(nonFiniteEntries)("returns null for $name in the cache entry", ({ entry }) => {
		// GIVEN
		seedEntry(entry);
		vi.spyOn(JSON, "parse").mockReturnValueOnce(entry);
		const testSubject = readCachedStars;

		// WHEN
		const result = testSubject();

		// THEN
		expect(result).toBeNull();
	});

	it("returns null when storage refuses to be read", () => {
		// GIVEN
		const getItem = vi.spyOn(localStorage, "getItem").mockImplementation(() => {
			throw new Error("storage denied");
		});
		const testSubject = readCachedStars;

		// WHEN
		const result = testSubject();

		// THEN
		expect(result).toBeNull();
		getItem.mockRestore();
	});
});

describe("fetchStars", () => {
	it("returns the star count and caches it with the fetch timestamp", async () => {
		// GIVEN
		freezeClock();
		server.use(starsHandler());
		const testSubject = fetchStars;

		// WHEN
		const result = await testSubject();

		// THEN
		expect(result).toBe(STARS);
		expect(JSON.parse(localStorage.getItem(CACHE_KEY) ?? "")).toEqual({
			fetchedAt: NOW,
			stars: STARS
		});
	});

	it.each([{ status: RATE_LIMITED }, { status: SERVER_ERROR }])(
		"rejects on a $status reply and caches nothing",
		async ({ status }) => {
			// GIVEN
			server.use(statusHandler(status));
			const testSubject = fetchStars;

			// WHEN
			const act = testSubject();

			// THEN
			await expect(act).rejects.toThrow(`GitHub replied ${status}.`);
			expect(localStorage.length).toBe(0);
		}
	);

	it("rejects an invalid json body and caches nothing", async () => {
		// GIVEN
		server.use(rawBodyHandler(INVALID_JSON));
		const testSubject = fetchStars;

		// WHEN
		const act = testSubject();

		// THEN
		await expect(act).rejects.toBeInstanceOf(SyntaxError);
		expect(localStorage.length).toBe(0);
	});

	it.each(badPayloads)("rejects $name and caches nothing", async ({ raw }) => {
		// GIVEN
		server.use(rawBodyHandler(raw));
		const testSubject = fetchStars;

		// WHEN
		const act = testSubject();

		// THEN
		await expect(act).rejects.toThrow("Unexpected GitHub payload.");
		expect(localStorage.length).toBe(0);
	});

	it("passes the abort signal through to fetch", async () => {
		// GIVEN
		server.use(starsHandler());
		const controller = new AbortController();
		const fetchSpy = vi.spyOn(globalThis, "fetch");
		const testSubject = fetchStars;

		// WHEN
		await testSubject(controller.signal);

		// THEN
		expect(fetchSpy).toHaveBeenCalledWith(API_URL, { signal: controller.signal });
	});

	it("still resolves when storage refuses the write", async () => {
		// GIVEN
		server.use(starsHandler());
		const setItem = vi.spyOn(localStorage, "setItem").mockImplementation(() => {
			throw new Error("quota exceeded");
		});
		const testSubject = fetchStars;

		// WHEN
		const result = await testSubject();

		// THEN
		expect(result).toBe(STARS);
		setItem.mockRestore();
	});
});
