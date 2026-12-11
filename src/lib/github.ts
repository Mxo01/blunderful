export const GITHUB_REPO = "Mxo01/blunderful";
export const GITHUB_REPO_URL = `https://github.com/${GITHUB_REPO}`;

const API_URL = `https://api.github.com/repos/${GITHUB_REPO}`;
const NAMESPACE = "blunderful:v1";
const CACHE_KEY = `${NAMESPACE}:github:stars:${GITHUB_REPO}`;
const CACHE_TTL = 60 * 60 * 1000;

interface StarCacheEntry {
	fetchedAt: number;
	stars: number;
}

function isCacheEntry(value: unknown): value is StarCacheEntry {
	if (typeof value !== "object" || value === null) return false;
	const { fetchedAt, stars } = value as Record<string, unknown>;
	return (
		typeof fetchedAt === "number" &&
		Number.isFinite(fetchedAt) &&
		typeof stars === "number" &&
		Number.isInteger(stars) &&
		stars >= 0
	);
}

/** A corrupt or expired entry is a miss, never an error. */
export function readCachedStars(): number | null {
	try {
		const raw = localStorage.getItem(CACHE_KEY);
		if (!raw) return null;
		const entry: unknown = JSON.parse(raw);
		if (!isCacheEntry(entry)) return null;
		if (Date.now() - entry.fetchedAt > CACHE_TTL) return null;
		return entry.stars;
	} catch {
		return null;
	}
}

function writeCachedStars(stars: number) {
	try {
		localStorage.setItem(
			CACHE_KEY,
			JSON.stringify({ fetchedAt: Date.now(), stars } satisfies StarCacheEntry)
		);
	} catch {
		// Storage full or disabled: the anchor still shows the count for this visit.
	}
}

/** Throws on any unusable answer; callers decide whether that matters. */
export async function fetchStars(signal?: AbortSignal) {
	const response = await fetch(API_URL, { signal });
	if (!response.ok) throw new Error(`GitHub replied ${response.status}.`);

	const data: unknown = await response.json();
	if (typeof data !== "object" || data === null) throw new Error("Unexpected GitHub payload.");
	const { stargazers_count: stars } = data as Record<string, unknown>;
	if (typeof stars !== "number" || !Number.isInteger(stars) || stars < 0) {
		throw new Error("Unexpected GitHub payload.");
	}

	writeCachedStars(stars);
	return stars;
}
