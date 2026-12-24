import { HttpResponse, http } from "msw";
import { describe, expect, it, vi } from "vite-plus/test";
import type { RawGame } from "./types";
import { server } from "@/test/server";
import * as clientModule from "./client";
import { ChessComError, currentMonthKey } from "./client";
import { readCachedGames, writeCachedGames } from "@/lib/storage";
import { syncGames, type SyncProgress } from "./sync";

const USERNAME = "erik";
const REQUEST_GAP_MS = 300;
const MAX_CONCURRENT_REQUESTS = 3;
const LATENCY_MS = 1000;
const FAILURE_DELAY_MS = 700;
const FLUSH_MS = 1;

const FAKE_NOW = new Date("2026-06-15T12:00:00Z");
const FAKE_MONTH = "2026-06";

const rawGame = (uuid: string, overrides: Partial<RawGame> = {}): RawGame => ({
	url: `https://www.chess.com/game/live/${uuid}`,
	pgn: "1. e4 e5",
	time_control: "180+2",
	end_time: 1_700_000_000,
	rated: true,
	uuid,
	time_class: "blitz",
	rules: "chess",
	white: { rating: 1500, result: "win", username: USERNAME },
	black: { rating: 1490, result: "resigned", username: "opponent" },
	...overrides
});

const shiftMonth = (month: string, offset: number) => {
	const [year, monthNumber] = month.split("-").map(Number) as [number, number];
	return currentMonthKey(new Date(Date.UTC(year, monthNumber - 1 + offset, 1)));
};

const monthKey = (offset: number) => shiftMonth(FAKE_MONTH, offset);

const monthsBetween = (count: number) =>
	Array.from({ length: count }, (_, index) => monthKey(index - count + 1));

const archiveUrl = (month: string) =>
	`https://api.chess.com/pub/player/${USERNAME}/games/${month.replace("-", "/")}`;

const archivesHandler = (months: string[]) =>
	http.get(`*/chesscom/player/${USERNAME}/games/archives`, () =>
		HttpResponse.json({ archives: months.map(archiveUrl) })
	);

const monthHandler = (month: string, games: RawGame[], onRequest?: (requestedAt: number) => void) =>
	http.get(`*/chesscom/player/${USERNAME}/games/${month.replace("-", "/")}`, () => {
		onRequest?.(Date.now());
		return HttpResponse.json({ games });
	});

interface Deferred<T> {
	promise: Promise<T>;
	resolve: (value: T) => void;
	reject: (reason: unknown) => void;
}

function deferred<T>(): Deferred<T> {
	let resolve!: (value: T) => void;
	let reject!: (reason: unknown) => void;
	const promise = new Promise<T>((res, rej) => {
		resolve = res;
		reject = rej;
	});
	return { promise, resolve, reject };
}

function abortable<T>(source: Promise<T>, signal?: AbortSignal): Promise<T> {
	if (!signal) return source;
	if (signal.aborted) return Promise.reject(signal.reason);

	return new Promise<T>((resolve, reject) => {
		const onAbort = () => reject(signal.reason);
		signal.addEventListener("abort", onAbort, { once: true });
		source.then(
			(value) => {
				signal.removeEventListener("abort", onAbort);
				resolve(value);
			},
			(error: unknown) => {
				signal.removeEventListener("abort", onAbort);
				reject(error);
			}
		);
	});
}

const rejectionReason = (promise: Promise<unknown>) =>
	promise.then(
		() => undefined,
		(error: unknown) => error
	);

const pendingMonths = (months: string[]) => {
	const pending = new Map<string, Deferred<RawGame[]>>();
	for (const month of months) pending.set(month, deferred<RawGame[]>());
	return pending;
};

const mockPendingFetches = (pending: Map<string, Deferred<RawGame[]>>) =>
	vi.spyOn(clientModule, "fetchMonth").mockImplementation((_username, month, signal) => {
		const entry = pending.get(month);
		if (!entry) return Promise.reject(new Error(`Unexpected month request: ${month}`));
		return abortable(entry.promise, signal);
	});

const useFakeClock = () => {
	vi.useFakeTimers();
	vi.setSystemTime(FAKE_NOW);
};

const currentMonth = currentMonthKey();
const previousMonth = shiftMonth(currentMonth, -1);
const twoMonthsAgo = shiftMonth(currentMonth, -2);

describe("syncGames over HTTP", () => {
	it("returns everything from cache when every month is cached", async () => {
		// GIVEN
		const cachedGames = [rawGame("cached", { end_time: 1_700_000_000 })];
		writeCachedGames(USERNAME, currentMonth, cachedGames);
		server.use(archivesHandler([currentMonth]));
		const testSubject = syncGames;

		// WHEN
		const result = await testSubject(USERNAME, { months: 1 });

		// THEN
		expect(result.fromCache).toBe(1);
		expect(result.fromNetwork).toBe(0);
		expect(result.games.map((game) => game.id)).toEqual(["cached"]);
	});

	it("fetches a missing month and caches it", async () => {
		// GIVEN
		const fetchedGames = [rawGame("fetched")];
		server.use(archivesHandler([currentMonth]), monthHandler(currentMonth, fetchedGames));
		const testSubject = syncGames;

		// WHEN
		const result = await testSubject(USERNAME, { months: 1 });

		// THEN
		expect(result.fromNetwork).toBe(1);
		expect(result.fromCache).toBe(0);
		expect(result.games.map((game) => game.id)).toEqual(["fetched"]);
		expect(readCachedGames(USERNAME, currentMonth, true)).toEqual(fetchedGames);
	});

	it("downloads the newest month first and reports the progress", async () => {
		// GIVEN
		const progress: SyncProgress[] = [];
		writeCachedGames(USERNAME, previousMonth, [rawGame("older")]);
		writeCachedGames(USERNAME, currentMonth, [rawGame("newer")]);
		server.use(archivesHandler([previousMonth, currentMonth]));
		const testSubject = syncGames;

		// WHEN
		const result = await testSubject(USERNAME, {
			onProgress: (entry) => progress.push(entry)
		});

		// THEN
		expect(progress).toEqual([
			{ done: 1, total: 2, month: currentMonth },
			{ done: 2, total: 2, month: previousMonth }
		]);
		expect(result.fromCache).toBe(2);
	});

	it("forces a refresh of the current month only", async () => {
		// GIVEN
		const requested: string[] = [];
		writeCachedGames(USERNAME, previousMonth, [rawGame("cached")]);
		writeCachedGames(USERNAME, currentMonth, [rawGame("stale")]);
		server.use(
			archivesHandler([previousMonth, currentMonth]),
			monthHandler(currentMonth, [rawGame("fresh")], () => requested.push(currentMonth))
		);
		const testSubject = syncGames;

		// WHEN
		const result = await testSubject(USERNAME, { force: true });

		// THEN
		expect(requested).toEqual([currentMonth]);
		expect(result.fromNetwork).toBe(1);
		expect(result.fromCache).toBe(1);
		expect(result.games.map((game) => game.id)).toEqual(["fresh", "cached"]);
	});

	it("deduplicates games by uuid across months", async () => {
		// GIVEN
		const shared = rawGame("shared");
		server.use(
			archivesHandler([previousMonth, currentMonth]),
			monthHandler(previousMonth, [shared, rawGame("older-only")]),
			monthHandler(currentMonth, [shared, rawGame("newer-only")])
		);
		const testSubject = syncGames;

		// WHEN
		const result = await testSubject(USERNAME, { months: 2 });

		// THEN
		expect(result.fromNetwork).toBe(2);
		expect(result.games.map((game) => game.id).sort()).toEqual([
			"newer-only",
			"older-only",
			"shared"
		]);
	});

	it("retries through the client backoff before resolving the month", async () => {
		// GIVEN
		const calls = { count: 0 };
		server.use(
			archivesHandler([currentMonth]),
			http.get(`*/chesscom/player/${USERNAME}/games/${currentMonth.replace("-", "/")}`, () => {
				calls.count += 1;
				return calls.count === 1
					? new HttpResponse(null, { status: 429 })
					: HttpResponse.json({ games: [rawGame("retried")] });
			})
		);
		const testSubject = syncGames;

		// WHEN
		const result = await testSubject(USERNAME, { months: 1 });

		// THEN
		expect(calls.count).toBe(2);
		expect(result.fromNetwork).toBe(1);
		expect(result.games.map((game) => game.id)).toEqual(["retried"]);
	});

	it("only selects the requested number of most recent months", async () => {
		// GIVEN
		writeCachedGames(USERNAME, twoMonthsAgo, [rawGame("third")]);
		writeCachedGames(USERNAME, previousMonth, [rawGame("second")]);
		writeCachedGames(USERNAME, currentMonth, [rawGame("first")]);
		server.use(archivesHandler([twoMonthsAgo, previousMonth, currentMonth]));
		const testSubject = syncGames;

		// WHEN
		const result = await testSubject(USERNAME, { months: 2 });

		// THEN
		expect(result.fromCache).toBe(2);
		expect(result.games.map((game) => game.id)).toEqual(["first", "second"]);
	});

	it("falls back to the default options", async () => {
		// GIVEN
		writeCachedGames(USERNAME, currentMonth, [rawGame("cached")]);
		server.use(archivesHandler([currentMonth]));
		const testSubject = syncGames;

		// WHEN
		const result = await testSubject(USERNAME);

		// THEN
		expect(result).toMatchObject({ fromCache: 1, fromNetwork: 0 });
	});

	it("ignores a malformed month response without games", async () => {
		// GIVEN
		server.use(
			archivesHandler([currentMonth]),
			http.get(`*/chesscom/player/${USERNAME}/games/${currentMonth.replace("-", "/")}`, () =>
				HttpResponse.json({})
			)
		);
		const testSubject = syncGames;

		// WHEN
		const result = await testSubject(USERNAME, { months: 1 });

		// THEN
		expect(result).toEqual({ games: [], fromCache: 0, fromNetwork: 1 });
	});

	it("returns an empty result when the player has no archives", async () => {
		// GIVEN
		server.use(archivesHandler([]));
		const testSubject = syncGames;

		// WHEN
		const result = await testSubject(USERNAME, { onProgress: () => undefined });

		// THEN
		expect(result).toEqual({ games: [], fromCache: 0, fromNetwork: 0 });
	});
});

describe("syncGames request scheduling", () => {
	it("keeps at most three requests in flight and spaces request starts", async () => {
		// GIVEN
		useFakeClock();
		const months = monthsBetween(5);
		vi.spyOn(clientModule, "fetchArchives").mockResolvedValue(months);
		const requestedAt: number[] = [];
		let inFlight = 0;
		let maxInFlight = 0;
		vi.spyOn(clientModule, "fetchMonth").mockImplementation((_username, month) => {
			requestedAt.push(Date.now());
			inFlight += 1;
			maxInFlight = Math.max(maxInFlight, inFlight);
			return new Promise<RawGame[]>((resolve) => {
				setTimeout(() => {
					inFlight -= 1;
					resolve([rawGame(`game-${month}`)]);
				}, LATENCY_MS);
			});
		});
		const testSubject = syncGames;

		// WHEN
		const attempt = testSubject(USERNAME, { months: months.length });
		await vi.advanceTimersByTimeAsync(LATENCY_MS * MAX_CONCURRENT_REQUESTS);
		const result = await attempt;

		// THEN
		expect(maxInFlight).toBe(MAX_CONCURRENT_REQUESTS);
		expect(requestedAt).toHaveLength(months.length);
		for (let index = 1; index < requestedAt.length; index += 1) {
			const gap = (requestedAt[index] ?? 0) - (requestedAt[index - 1] ?? 0);
			expect(gap).toBeGreaterThanOrEqual(REQUEST_GAP_MS);
		}
		expect(result.fromNetwork).toBe(months.length);
		expect(vi.getTimerCount()).toBe(0);
	});

	it("reports progress contiguously newest first when the middle fetch resolves last", async () => {
		// GIVEN
		useFakeClock();
		const months = monthsBetween(3);
		const newest = monthKey(0);
		const middle = monthKey(-1);
		const oldest = monthKey(-2);
		const pending = pendingMonths(months);
		vi.spyOn(clientModule, "fetchArchives").mockResolvedValue(months);
		const fetchMonthSpy = mockPendingFetches(pending);
		const progress: SyncProgress[] = [];
		const testSubject = syncGames;

		// WHEN
		const attempt = testSubject(USERNAME, {
			months: months.length,
			onProgress: (entry) => progress.push(entry)
		});
		await vi.advanceTimersByTimeAsync(REQUEST_GAP_MS * 2);
		expect(fetchMonthSpy.mock.calls.map(([, month]) => month)).toEqual([newest, middle, oldest]);

		pending.get(newest)?.resolve([rawGame("newest")]);
		await vi.advanceTimersByTimeAsync(0);
		expect(progress).toEqual([{ done: 1, total: 3, month: newest }]);
		expect(readCachedGames(USERNAME, newest, true)).toEqual([rawGame("newest")]);
		expect(readCachedGames(USERNAME, middle, true)).toBeNull();

		pending.get(oldest)?.resolve([rawGame("oldest")]);
		await vi.advanceTimersByTimeAsync(0);
		expect(progress).toHaveLength(1);

		pending.get(middle)?.resolve([rawGame("middle")]);
		await vi.advanceTimersByTimeAsync(0);
		const result = await attempt;

		// THEN
		expect(progress).toEqual([
			{ done: 1, total: 3, month: newest },
			{ done: 2, total: 3, month: middle },
			{ done: 3, total: 3, month: oldest }
		]);
		expect(result.fromNetwork).toBe(3);
		expect(readCachedGames(USERNAME, middle, true)).toEqual([rawGame("middle")]);
		expect(vi.getTimerCount()).toBe(0);
	});

	it("merges cached and network months in newest-first progress order", async () => {
		// GIVEN
		useFakeClock();
		const months = monthsBetween(3);
		const newest = monthKey(0);
		const middle = monthKey(-1);
		const oldest = monthKey(-2);
		const cachedNewest = [rawGame("cached-newest")];
		const cachedOldest = [rawGame("cached-oldest")];
		writeCachedGames(USERNAME, newest, cachedNewest);
		writeCachedGames(USERNAME, oldest, cachedOldest);
		const pending = pendingMonths([middle]);
		vi.spyOn(clientModule, "fetchArchives").mockResolvedValue(months);
		const fetchMonthSpy = mockPendingFetches(pending);
		const progress: SyncProgress[] = [];
		const testSubject = syncGames;

		// WHEN
		const attempt = testSubject(USERNAME, {
			months: months.length,
			onProgress: (entry) => progress.push(entry)
		});
		await vi.advanceTimersByTimeAsync(FLUSH_MS);
		pending.get(middle)?.resolve([rawGame("network-middle")]);
		const result = await attempt;

		// THEN
		expect(fetchMonthSpy).toHaveBeenCalledTimes(1);
		expect(fetchMonthSpy.mock.calls[0]?.[1]).toBe(middle);
		expect(progress).toEqual([
			{ done: 1, total: 3, month: newest },
			{ done: 2, total: 3, month: middle },
			{ done: 3, total: 3, month: oldest }
		]);
		expect(result.fromCache).toBe(2);
		expect(result.fromNetwork).toBe(1);
		expect(result.games.map((game) => game.id).sort()).toEqual([
			"cached-newest",
			"cached-oldest",
			"network-middle"
		]);
	});

	it("stops progress on malformed archive entries", async () => {
		// GIVEN
		useFakeClock();
		const validMonth = monthKey(-1);
		const malformed: string[] = [];
		malformed[1] = validMonth;
		vi.spyOn(clientModule, "fetchArchives").mockResolvedValue(malformed);
		vi.spyOn(clientModule, "fetchMonth").mockImplementation((_username, month) =>
			Promise.resolve([rawGame(`game-${String(month)}`)])
		);
		const progress: SyncProgress[] = [];
		const testSubject = syncGames;

		// WHEN
		const attempt = testSubject(USERNAME, {
			months: malformed.length,
			onProgress: (entry) => progress.push(entry)
		});
		await vi.advanceTimersByTimeAsync(REQUEST_GAP_MS * 2);
		const result = await attempt;

		// THEN
		expect(progress).toEqual([{ done: 1, total: 2, month: validMonth }]);
		expect(result.fromNetwork).toBe(2);
		expect(vi.getTimerCount()).toBe(0);
	});
});

describe("syncGames offline fallback", () => {
	it("serves the newest cached months ignoring ttl and deduplicates them", async () => {
		// GIVEN
		useFakeClock();
		const shared = rawGame("shared");
		vi.setSystemTime(new Date("2020-01-01T00:00:00Z"));
		writeCachedGames(USERNAME, monthKey(-2), [rawGame("april")]);
		writeCachedGames(USERNAME, monthKey(-1), [shared, rawGame("may")]);
		writeCachedGames(USERNAME, FAKE_MONTH, [shared, rawGame("june")]);
		vi.setSystemTime(FAKE_NOW);
		const networkError = new TypeError("Failed to fetch");
		vi.spyOn(clientModule, "fetchArchives").mockRejectedValue(networkError);
		const fetchMonthSpy = vi.spyOn(clientModule, "fetchMonth");
		const testSubject = syncGames;

		// WHEN
		const result = await testSubject(USERNAME, { months: 2 });

		// THEN
		expect(result.fromCache).toBe(2);
		expect(result.fromNetwork).toBe(0);
		expect(result.games.map((game) => game.id).sort()).toEqual(["june", "may", "shared"]);
		expect(fetchMonthSpy).not.toHaveBeenCalled();
	});

	it("rethrows the original error when nothing is cached", async () => {
		// GIVEN
		useFakeClock();
		const networkError = new TypeError("Failed to fetch");
		vi.spyOn(clientModule, "fetchArchives").mockRejectedValue(networkError);
		const testSubject = syncGames;

		// WHEN
		const attempt = testSubject(USERNAME);

		// THEN
		await expect(attempt).rejects.toBe(networkError);
	});

	it("falls back to cache when the archives call rejects a non-error value", async () => {
		// GIVEN
		useFakeClock();
		writeCachedGames(USERNAME, FAKE_MONTH, [rawGame("cached")]);
		vi.spyOn(clientModule, "fetchArchives").mockRejectedValue("offline");
		const testSubject = syncGames;

		// WHEN
		const result = await testSubject(USERNAME, { months: 1 });

		// THEN
		expect(result.fromCache).toBe(1);
		expect(result.fromNetwork).toBe(0);
		expect(result.games.map((game) => game.id)).toEqual(["cached"]);
	});

	it("propagates a chess.com error without using the cache", async () => {
		// GIVEN
		useFakeClock();
		writeCachedGames(USERNAME, FAKE_MONTH, [rawGame("cached")]);
		const error = new ChessComError("No player with that username on chess.com.", 404);
		vi.spyOn(clientModule, "fetchArchives").mockRejectedValue(error);
		const testSubject = syncGames;

		// WHEN
		const attempt = testSubject(USERNAME, { months: 1 });

		// THEN
		await expect(attempt).rejects.toBe(error);
	});

	it("propagates an AbortError from the archives call", async () => {
		// GIVEN
		useFakeClock();
		writeCachedGames(USERNAME, FAKE_MONTH, [rawGame("cached")]);
		const abortError = Object.assign(new Error("aborted"), { name: "AbortError" });
		vi.spyOn(clientModule, "fetchArchives").mockRejectedValue(abortError);
		const testSubject = syncGames;

		// WHEN
		const attempt = testSubject(USERNAME, { months: 1 });

		// THEN
		await expect(attempt).rejects.toBe(abortError);
	});

	it("propagates the archives error when the signal was aborted", async () => {
		// GIVEN
		useFakeClock();
		const controller = new AbortController();
		const error = new Error("socket closed");
		vi.spyOn(clientModule, "fetchArchives").mockImplementation(() => {
			controller.abort(error);
			return Promise.reject(error);
		});
		const testSubject = syncGames;

		// WHEN
		const attempt = testSubject(USERNAME, { signal: controller.signal });

		// THEN
		await expect(attempt).rejects.toBe(error);
	});
});

describe("syncGames aborts", () => {
	it("rejects with the abort reason when aborted while archives load", async () => {
		// GIVEN
		useFakeClock();
		const controller = new AbortController();
		const reason = new Error("cancelled");
		vi.spyOn(clientModule, "fetchArchives").mockImplementation(() => {
			controller.abort(reason);
			return Promise.resolve([FAKE_MONTH]);
		});
		const fetchMonthSpy = vi.spyOn(clientModule, "fetchMonth");
		const testSubject = syncGames;

		// WHEN
		const attempt = testSubject(USERNAME, { signal: controller.signal });

		// THEN
		await expect(attempt).rejects.toBe(reason);
		expect(fetchMonthSpy).not.toHaveBeenCalled();
	});

	it("aborts while waiting for the request gate and clears the timer", async () => {
		// GIVEN
		useFakeClock();
		const months = monthsBetween(2);
		const controller = new AbortController();
		const reason = new Error("cancelled");
		const pending = pendingMonths(months);
		vi.spyOn(clientModule, "fetchArchives").mockResolvedValue(months);
		const fetchMonthSpy = mockPendingFetches(pending);
		const testSubject = syncGames;

		// WHEN
		const attempt = testSubject(USERNAME, { months: months.length, signal: controller.signal });
		await vi.advanceTimersByTimeAsync(FLUSH_MS);
		expect(fetchMonthSpy).toHaveBeenCalledTimes(1);
		expect(vi.getTimerCount()).toBe(1);

		controller.abort(reason);

		// THEN
		await expect(attempt).rejects.toBe(reason);
		expect(vi.getTimerCount()).toBe(0);
	});

	it("aborts an in-flight fetch and rejects promptly", async () => {
		// GIVEN
		useFakeClock();
		const controller = new AbortController();
		const reason = new Error("cancelled");
		const pending = pendingMonths([FAKE_MONTH]);
		vi.spyOn(clientModule, "fetchArchives").mockResolvedValue([FAKE_MONTH]);
		const fetchMonthSpy = mockPendingFetches(pending);
		const testSubject = syncGames;

		// WHEN
		const attempt = testSubject(USERNAME, { months: 1, signal: controller.signal });
		await vi.advanceTimersByTimeAsync(FLUSH_MS);
		expect(fetchMonthSpy).toHaveBeenCalledTimes(1);

		controller.abort(reason);

		// THEN
		await expect(attempt).rejects.toBe(reason);
		expect(vi.getTimerCount()).toBe(0);
	});

	it("aborts queued workers before the first request starts", async () => {
		// GIVEN
		useFakeClock();
		const months = monthsBetween(2);
		const controller = new AbortController();
		const reason = new Error("cancelled");
		const pending = pendingMonths(months);
		vi.spyOn(clientModule, "fetchArchives").mockResolvedValue(months);
		const fetchMonthSpy = mockPendingFetches(pending);
		const realNow = Date.now.bind(Date);
		vi.spyOn(Date, "now").mockImplementation(() => {
			controller.abort(reason);
			return realNow();
		});
		const testSubject = syncGames;

		// WHEN
		const attempt = testSubject(USERNAME, { months: months.length, signal: controller.signal });
		const outcome = rejectionReason(attempt);
		await vi.advanceTimersByTimeAsync(FLUSH_MS);

		// THEN
		expect(await outcome).toBe(reason);
		expect(fetchMonthSpy).not.toHaveBeenCalled();
		expect(vi.getTimerCount()).toBe(0);
	});

	it("aborts when the signal fires while the request delay is computed", async () => {
		// GIVEN
		useFakeClock();
		const months = monthsBetween(2);
		const controller = new AbortController();
		const reason = new Error("cancelled");
		const pending = pendingMonths(months);
		vi.spyOn(clientModule, "fetchArchives").mockResolvedValue(months);
		const fetchMonthSpy = mockPendingFetches(pending);
		const realNow = Date.now.bind(Date);
		vi.spyOn(Date, "now").mockImplementation(() => {
			if (fetchMonthSpy.mock.calls.length === 1) controller.abort(reason);
			return realNow();
		});
		const testSubject = syncGames;

		// WHEN
		const attempt = testSubject(USERNAME, { months: months.length, signal: controller.signal });
		const outcome = rejectionReason(attempt);
		await vi.advanceTimersByTimeAsync(FLUSH_MS);

		// THEN
		expect(await outcome).toBe(reason);
		expect(fetchMonthSpy).toHaveBeenCalledTimes(1);
		expect(vi.getTimerCount()).toBe(0);
	});

	it("aborts when the signal fires just after the request gate wait", async () => {
		// GIVEN
		useFakeClock();
		const months = monthsBetween(2);
		const controller = new AbortController();
		const reason = new Error("cancelled");
		const pending = pendingMonths(months);
		vi.spyOn(clientModule, "fetchArchives").mockResolvedValue(months);
		const fetchMonthSpy = mockPendingFetches(pending);
		const testSubject = syncGames;

		// WHEN
		const attempt = testSubject(USERNAME, { months: months.length, signal: controller.signal });
		const outcome = rejectionReason(attempt);
		await vi.advanceTimersByTimeAsync(FLUSH_MS);
		expect(fetchMonthSpy).toHaveBeenCalledTimes(1);
		expect(vi.getTimerCount()).toBe(1);

		vi.advanceTimersByTime(REQUEST_GAP_MS);
		void Promise.resolve().then(() => controller.abort(reason));

		// THEN
		expect(await outcome).toBe(reason);
		expect(fetchMonthSpy).toHaveBeenCalledTimes(1);
		expect(vi.getTimerCount()).toBe(0);
	});

	it("stops the pool when progress aborts the sync", async () => {
		// GIVEN
		useFakeClock();
		const months = monthsBetween(4);
		const newest = monthKey(0);
		const controller = new AbortController();
		const reason = new Error("cancelled");
		const pending = pendingMonths(months);
		vi.spyOn(clientModule, "fetchArchives").mockResolvedValue(months);
		const fetchMonthSpy = mockPendingFetches(pending);
		const progress: SyncProgress[] = [];
		const testSubject = syncGames;

		// WHEN
		const attempt = testSubject(USERNAME, {
			months: months.length,
			signal: controller.signal,
			onProgress: (entry) => {
				progress.push(entry);
				controller.abort(reason);
			}
		});
		await vi.advanceTimersByTimeAsync(REQUEST_GAP_MS * 2);
		expect(fetchMonthSpy).toHaveBeenCalledTimes(3);
		pending.get(newest)?.resolve([rawGame("newest")]);

		// THEN
		await expect(attempt).rejects.toBe(reason);
		expect(progress).toEqual([{ done: 1, total: 4, month: newest }]);
		expect(fetchMonthSpy).toHaveBeenCalledTimes(3);
		expect(vi.getTimerCount()).toBe(0);
	});

	it("aborts the remaining requests when the first month fails", async () => {
		// GIVEN
		useFakeClock();
		const months = monthsBetween(4);
		const newest = monthKey(0);
		const failure = new Error("first month failed");
		const pending = pendingMonths(months.filter((month) => month !== newest));
		const signals: AbortSignal[] = [];
		vi.spyOn(clientModule, "fetchArchives").mockResolvedValue(months);
		vi.spyOn(clientModule, "fetchMonth").mockImplementation((_username, month, signal) => {
			if (signal) signals.push(signal);
			if (month === newest) {
				return new Promise<RawGame[]>((_resolve, reject) => {
					setTimeout(() => reject(failure), FAILURE_DELAY_MS);
				});
			}
			const entry = pending.get(month);
			if (!entry) return Promise.reject(new Error(`Unexpected month request: ${month}`));
			return abortable(entry.promise, signal);
		});
		const testSubject = syncGames;

		// WHEN
		const attempt = testSubject(USERNAME, { months: months.length });
		const outcome = rejectionReason(attempt);
		await vi.advanceTimersByTimeAsync(FAILURE_DELAY_MS);

		// THEN
		expect(await outcome).toBe(failure);
		expect(signals).toHaveLength(MAX_CONCURRENT_REQUESTS);
		expect(signals.every((signal) => signal.aborted)).toBe(true);
		expect(vi.getTimerCount()).toBe(0);
	});
});
