import type { RawGame } from "./chesscom/types";

const NAMESPACE = "blunderful:v1";
const CURRENT_MONTH_TTL = 10 * 60 * 1000;
const PAST_MONTH_TTL = 30 * 24 * 60 * 60 * 1000;

interface CacheEntry {
	fetchedAt: number;
	games: RawGame[];
}

function gamesPrefix(username: string) {
	return `${NAMESPACE}:games:${username.toLowerCase()}:`;
}

function monthKey(username: string, month: string) {
	return `${gamesPrefix(username)}${month}`;
}

function readJson<T>(key: string): T | null {
	try {
		const raw = localStorage.getItem(key);
		return raw ? (JSON.parse(raw) as T) : null;
	} catch {
		return null;
	}
}

function writeJson(key: string, value: unknown) {
	try {
		localStorage.setItem(key, JSON.stringify(value));
	} catch {
		// Storage full or disabled: the app still works, it just re-fetches.
	}
}

export function readCachedGames(username: string, month: string, isCurrentMonth: boolean) {
	const entry = readJson<CacheEntry>(monthKey(username, month));
	if (!entry) return null;
	const ttl = isCurrentMonth ? CURRENT_MONTH_TTL : PAST_MONTH_TTL;
	if (Date.now() - entry.fetchedAt > ttl) return null;
	return entry.games;
}

export interface CachedMonth {
	month: string;
	games: RawGame[];
}

/** Every cached month for a username, oldest first, ignoring TTL so offline sync can still read history. */
export function readAllCachedGames(username: string): CachedMonth[] {
	const prefix = gamesPrefix(username);
	try {
		return Object.keys(localStorage)
			.filter((key) => key.startsWith(prefix))
			.map((key) => ({ month: key.slice(prefix.length), entry: readJson<CacheEntry>(key) }))
			.filter((item): item is { month: string; entry: CacheEntry } => item.entry !== null)
			.map(({ month, entry }) => ({ month, games: entry.games }))
			.sort((a, b) => a.month.localeCompare(b.month));
	} catch {
		return [];
	}
}

export function writeCachedGames(username: string, month: string, games: RawGame[]) {
	writeJson(monthKey(username, month), { fetchedAt: Date.now(), games } satisfies CacheEntry);
}

export function clearCache(username: string) {
	const prefix = gamesPrefix(username);
	try {
		const keys = Object.keys(localStorage).filter((key) => key.startsWith(prefix));
		for (const key of keys) localStorage.removeItem(key);
	} catch {
		// Ignored: nothing to clear when storage is unavailable.
	}
}
