import { describe, expect, it, vi } from "vite-plus/test";
import type { RawGame } from "./chesscom/types";
import { clearCache, readAllCachedGames, readCachedGames, writeCachedGames } from "./storage";

const NAMESPACE = "blunderful:v1";
const CURRENT_MONTH_TTL_MS = 10 * 60 * 1000;
const PAST_MONTH_TTL_MS = 30 * 24 * 60 * 60 * 1000;
const NOW = new Date(2026, 5, 15, 12).getTime();

const rawGame = (overrides: Partial<RawGame> = {}): RawGame => ({
	url: "https://www.chess.com/game/live/1",
	pgn: "",
	time_control: "180+2",
	end_time: 1_700_000_000,
	rated: true,
	uuid: "uuid-1",
	time_class: "blitz",
	rules: "chess",
	white: { rating: 1500, result: "win", username: "erik" },
	black: { rating: 1490, result: "resigned", username: "opponent" },
	...overrides
});

const cacheKey = (username: string, month: string) =>
	`${NAMESPACE}:games:${username.toLowerCase()}:${month}`;

const seedCache = (username: string, month: string, fetchedAt: number, games: RawGame[]) => {
	localStorage.setItem(cacheKey(username, month), JSON.stringify({ fetchedAt, games }));
};

describe("readCachedGames", () => {
	it("returns null when nothing is cached", () => {
		// GIVEN
		const testSubject = readCachedGames;

		// WHEN
		const result = testSubject("erik", "2026-06", true);

		// THEN
		expect(result).toBeNull();
	});

	it("returns the cached games for a fresh current month entry", () => {
		// GIVEN
		vi.useFakeTimers();
		vi.setSystemTime(NOW);
		const games = [rawGame()];
		seedCache("erik", "2026-06", NOW - CURRENT_MONTH_TTL_MS + 1, games);
		const testSubject = readCachedGames;

		// WHEN
		const result = testSubject("erik", "2026-06", true);

		// THEN
		expect(result).toEqual(games);
	});

	it("keeps a current month entry that is exactly at the ttl boundary", () => {
		// GIVEN
		vi.useFakeTimers();
		vi.setSystemTime(NOW);
		const games = [rawGame()];
		seedCache("erik", "2026-06", NOW - CURRENT_MONTH_TTL_MS, games);
		const testSubject = readCachedGames;

		// WHEN
		const result = testSubject("erik", "2026-06", true);

		// THEN
		expect(result).toEqual(games);
	});

	it("drops a current month entry older than the current month ttl", () => {
		// GIVEN
		vi.useFakeTimers();
		vi.setSystemTime(NOW);
		seedCache("erik", "2026-06", NOW - CURRENT_MONTH_TTL_MS - 1, [rawGame()]);
		const testSubject = readCachedGames;

		// WHEN
		const result = testSubject("erik", "2026-06", true);

		// THEN
		expect(result).toBeNull();
	});

	it("keeps a past month entry beyond the current month ttl", () => {
		// GIVEN
		vi.useFakeTimers();
		vi.setSystemTime(NOW);
		const games = [rawGame()];
		seedCache("erik", "2026-05", NOW - CURRENT_MONTH_TTL_MS - 1, games);
		const testSubject = readCachedGames;

		// WHEN
		const result = testSubject("erik", "2026-05", false);

		// THEN
		expect(result).toEqual(games);
	});

	it("drops a past month entry older than the past month ttl", () => {
		// GIVEN
		vi.useFakeTimers();
		vi.setSystemTime(NOW);
		seedCache("erik", "2026-01", NOW - PAST_MONTH_TTL_MS - 1, [rawGame()]);
		const testSubject = readCachedGames;

		// WHEN
		const result = testSubject("erik", "2026-01", false);

		// THEN
		expect(result).toBeNull();
	});

	it("returns null when the cached payload is not valid json", () => {
		// GIVEN
		localStorage.setItem(cacheKey("erik", "2026-06"), "{not json");
		const testSubject = readCachedGames;

		// WHEN
		const result = testSubject("erik", "2026-06", true);

		// THEN
		expect(result).toBeNull();
	});

	it("returns null when storage refuses to be read", () => {
		// GIVEN
		const getItem = vi.spyOn(localStorage, "getItem").mockImplementation(() => {
			throw new Error("storage denied");
		});
		const testSubject = readCachedGames;

		// WHEN
		const result = testSubject("erik", "2026-06", true);

		// THEN
		expect(result).toBeNull();
		getItem.mockRestore();
	});
});

describe("readAllCachedGames", () => {
	it("returns every cached month sorted oldest first, ignoring ttl", () => {
		// GIVEN
		vi.useFakeTimers();
		vi.setSystemTime(NOW);
		const stale = NOW - PAST_MONTH_TTL_MS - 1;
		const march = [rawGame({ uuid: "march" })];
		const april = [rawGame({ uuid: "april" })];
		const may = [rawGame({ uuid: "may" })];
		seedCache("erik", "2026-05", stale, may);
		seedCache("erik", "2026-03", stale, march);
		seedCache("erik", "2026-04", stale, april);
		const testSubject = readAllCachedGames;

		// WHEN
		const result = testSubject("ERIK");

		// THEN
		expect(result).toEqual([
			{ month: "2026-03", games: march },
			{ month: "2026-04", games: april },
			{ month: "2026-05", games: may }
		]);
	});

	it("skips malformed and empty payloads of the requested user", () => {
		// GIVEN
		const games = [rawGame()];
		seedCache("erik", "2026-05", NOW, games);
		localStorage.setItem(cacheKey("erik", "2026-04"), "{not json");
		localStorage.setItem(cacheKey("erik", "2026-03"), "null");
		localStorage.setItem(cacheKey("erik", "2026-02"), "");
		localStorage.setItem(cacheKey("other", "2026-05"), JSON.stringify({ fetchedAt: NOW, games }));
		const testSubject = readAllCachedGames;

		// WHEN
		const result = testSubject("erik");

		// THEN
		expect(result).toEqual([{ month: "2026-05", games }]);
	});

	it("returns an empty list when storage refuses to enumerate its keys", () => {
		// GIVEN
		const keys = vi.spyOn(Object, "keys").mockImplementation(() => {
			throw new Error("storage denied");
		});
		const testSubject = readAllCachedGames;

		// WHEN
		const result = testSubject("erik");

		// THEN
		expect(result).toEqual([]);
		keys.mockRestore();
	});
});

describe("writeCachedGames", () => {
	it("stores the games with the fetch timestamp under a lowercase key", () => {
		// GIVEN
		vi.useFakeTimers();
		vi.setSystemTime(NOW);
		const games = [rawGame({ uuid: "uuid-9" })];
		const testSubject = writeCachedGames;

		// WHEN
		testSubject("Erik", "2026-06", games);

		// THEN
		expect(JSON.parse(localStorage.getItem(cacheKey("erik", "2026-06")) ?? "")).toEqual({
			fetchedAt: NOW,
			games
		});
	});

	it("stays silent when storage refuses to be written", () => {
		// GIVEN
		const setItem = vi.spyOn(localStorage, "setItem").mockImplementation(() => {
			throw new Error("quota exceeded");
		});
		const games = [rawGame()];
		const testSubject = writeCachedGames;

		// WHEN
		const act = () => testSubject("erik", "2026-06", games);

		// THEN
		expect(act).not.toThrow();
		expect(setItem).toHaveBeenCalled();
		setItem.mockRestore();
		expect(localStorage.length).toBe(0);
	});
});

describe("clearCache", () => {
	it("removes only the keys of the requested user", () => {
		// GIVEN
		const month = "2026-06";
		localStorage.setItem(cacheKey("erik", month), "[]");
		localStorage.setItem(cacheKey("other", month), "[]");
		const testSubject = clearCache;

		// WHEN
		testSubject("Erik");

		// THEN
		expect(localStorage.getItem(cacheKey("erik", month))).toBeNull();
		expect(localStorage.getItem(cacheKey("other", month))).toBe("[]");
	});

	it("stays silent when storage is unavailable", () => {
		// GIVEN
		localStorage.setItem(cacheKey("erik", "2026-06"), "[]");
		const removeItem = vi.spyOn(localStorage, "removeItem").mockImplementation(() => {
			throw new Error("storage disabled");
		});
		const testSubject = clearCache;

		// WHEN
		const act = () => testSubject("erik");

		// THEN
		expect(act).not.toThrow();
		expect(removeItem).toHaveBeenCalled();
		removeItem.mockRestore();
	});
});
