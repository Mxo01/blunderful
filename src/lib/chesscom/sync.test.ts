import { HttpResponse, http } from "msw";
import { describe, expect, it } from "vite-plus/test";
import type { RawGame } from "./types";
import { server } from "@/test/server";
import { currentMonthKey } from "./client";
import { readCachedGames, writeCachedGames } from "@/lib/storage";
import { syncGames } from "./sync";

const USERNAME = "erik";
const REQUEST_GAP_MS = 300;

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

const currentMonth = currentMonthKey();
const previousMonth = shiftMonth(currentMonth, -1);
const twoMonthsAgo = shiftMonth(currentMonth, -2);

describe("syncGames", () => {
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
		const progress: { done: number; total: number; month: string }[] = [];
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

	it("waits between two network requests", async () => {
		// GIVEN
		const requestedAt: number[] = [];
		server.use(
			archivesHandler([previousMonth, currentMonth]),
			monthHandler(currentMonth, [rawGame("newer")], (at) => requestedAt.push(at)),
			monthHandler(previousMonth, [rawGame("older")], (at) => requestedAt.push(at))
		);
		const testSubject = syncGames;

		// WHEN
		await testSubject(USERNAME, { months: 2 });

		// THEN
		expect(requestedAt).toHaveLength(2);
		const [first, second] = requestedAt;
		expect((second ?? 0) - (first ?? 0)).toBeGreaterThanOrEqual(REQUEST_GAP_MS);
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
