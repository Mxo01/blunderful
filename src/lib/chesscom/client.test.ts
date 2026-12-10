import { HttpResponse, http } from "msw";
import { describe, expect, it, vi } from "vite-plus/test";
import type { RawGame } from "./types";
import { server } from "@/test/server";
import {
	ChessComError,
	currentMonthKey,
	fetchArchives,
	fetchMonth,
	fetchProfile,
	monthKeyFromArchive
} from "./client";

const PROFILE = {
	username: "erik",
	name: "Erik Allebest",
	title: "GM",
	avatar: "https://images.chesscomfiles.com/avatar.png"
};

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

/** Answers the given statuses in order, repeating the last one. */
const profileSequence = (statuses: number[]) => {
	const calls = { count: 0 };
	const handler = http.get("*/chesscom/player/:handle", () => {
		const status = statuses[Math.min(calls.count, statuses.length - 1)] ?? 500;
		calls.count += 1;
		return status === 200 ? HttpResponse.json(PROFILE) : new HttpResponse(null, { status });
	});
	return { handler, calls };
};

describe("fetchProfile", () => {
	it("maps every profile field", async () => {
		// GIVEN
		server.use(http.get("*/chesscom/player/erik", () => HttpResponse.json(PROFILE)));
		const testSubject = fetchProfile;

		// WHEN
		const result = await testSubject("erik");

		// THEN
		expect(result).toEqual(PROFILE);
	});

	it("turns missing optional fields into nulls", async () => {
		// GIVEN
		server.use(http.get("*/chesscom/player/erik", () => HttpResponse.json({ username: "erik" })));
		const testSubject = fetchProfile;

		// WHEN
		const result = await testSubject("erik");

		// THEN
		expect(result).toEqual({ username: "erik", name: null, title: null, avatar: null });
	});

	it("asks for the lowercase and encoded handle", async () => {
		// GIVEN
		const requested: string[] = [];
		server.use(
			http.get("*/chesscom/player/:handle", ({ request }) => {
				requested.push(request.url);
				return HttpResponse.json(PROFILE);
			})
		);
		const testSubject = fetchProfile;

		// WHEN
		await testSubject("Erik J");

		// THEN
		expect(requested).toHaveLength(1);
		expect(requested[0]).toMatch(/\/chesscom\/player\/erik%20j$/);
	});

	it("passes the abort signal through", async () => {
		// GIVEN
		server.use(http.get("*/chesscom/player/erik", () => HttpResponse.json(PROFILE)));
		const controller = new AbortController();
		const testSubject = fetchProfile;

		// WHEN
		const result = await testSubject("erik", controller.signal);

		// THEN
		expect(result.username).toBe(PROFILE.username);
	});

	it("reports a missing player as a 404", async () => {
		// GIVEN
		server.use(http.get("*/chesscom/player/erik", () => new HttpResponse(null, { status: 404 })));
		const testSubject = fetchProfile;

		// WHEN
		const attempt = testSubject("erik");

		// THEN
		await expect(attempt).rejects.toMatchObject({
			name: "ChessComError",
			message: "No player with that username on chess.com.",
			status: 404
		});
	});

	it("does not retry a plain client error", async () => {
		// GIVEN
		const { handler, calls } = profileSequence([403, 200]);
		server.use(handler);
		const testSubject = fetchProfile;

		// WHEN
		const attempt = testSubject("erik");

		// THEN
		await expect(attempt).rejects.toBeInstanceOf(ChessComError);
		await expect(attempt).rejects.toMatchObject({
			message: "chess.com replied 403.",
			status: 403
		});
		expect(calls.count).toBe(1);
	});

	it("retries a rate limited request and then succeeds", async () => {
		// GIVEN
		const { handler, calls } = profileSequence([429, 200]);
		server.use(handler);
		const testSubject = fetchProfile;

		// WHEN
		const result = await testSubject("erik");

		// THEN
		expect(result.username).toBe(PROFILE.username);
		expect(calls.count).toBe(2);
	});

	it("retries a server error and then succeeds", async () => {
		// GIVEN
		const { handler, calls } = profileSequence([503, 200]);
		server.use(handler);
		const testSubject = fetchProfile;

		// WHEN
		const result = await testSubject("erik");

		// THEN
		expect(result.username).toBe(PROFILE.username);
		expect(calls.count).toBe(2);
	});

	it("gives up after three rate limited attempts", async () => {
		// GIVEN
		const { handler, calls } = profileSequence([429]);
		server.use(handler);
		const testSubject = fetchProfile;

		// WHEN
		const attempt = testSubject("erik");

		// THEN
		await expect(attempt).rejects.toMatchObject({
			message: "chess.com is rate limiting us. Try again in a minute.",
			status: 429
		});
		expect(calls.count).toBe(3);
	});

	it("gives up after three server errors", async () => {
		// GIVEN
		const { handler, calls } = profileSequence([502]);
		server.use(handler);
		const testSubject = fetchProfile;

		// WHEN
		const attempt = testSubject("erik");

		// THEN
		await expect(attempt).rejects.toMatchObject({
			message: "chess.com is having a bad day. Try again in a minute.",
			status: 502
		});
		expect(calls.count).toBe(3);
	});
});

describe("fetchArchives", () => {
	it("maps the archive urls into month keys and drops unknown shapes", async () => {
		// GIVEN
		server.use(
			http.get("*/chesscom/player/erik/games/archives", () =>
				HttpResponse.json({
					archives: [
						"https://api.chess.com/pub/player/erik/games/2026/01",
						"https://api.chess.com/pub/player/erik/games/2026/02"
					]
				})
			)
		);
		const testSubject = fetchArchives;

		// WHEN
		const result = await testSubject("erik");

		// THEN
		expect(result).toEqual(["2026-01", "2026-02"]);
	});

	it("returns an empty list when the player has no archives", async () => {
		// GIVEN
		server.use(
			http.get("*/chesscom/player/erik/games/archives", () => HttpResponse.json({ archives: [] }))
		);
		const testSubject = fetchArchives;

		// WHEN
		const result = await testSubject("erik");

		// THEN
		expect(result).toEqual([]);
	});
});

describe("fetchMonth", () => {
	it("asks for the year and month of the key and returns the games", async () => {
		// GIVEN
		const games = [rawGame()];
		server.use(
			http.get("*/chesscom/player/erik/games/2026/03", () => HttpResponse.json({ games }))
		);
		const testSubject = fetchMonth;

		// WHEN
		const result = await testSubject("erik", "2026-03");

		// THEN
		expect(result).toEqual(games);
	});
});

describe("monthKeyFromArchive", () => {
	const cases: { name: string; url: string; expected: string | null }[] = [
		{
			name: "a monthly archive",
			url: "https://api.chess.com/pub/player/erik/games/2026/09",
			expected: "2026-09"
		},
		{
			name: "a url without a month",
			url: "https://api.chess.com/pub/player/erik/games",
			expected: null
		},
		{ name: "an empty string", url: "", expected: null }
	];

	it.each(cases)("maps $name to $expected", ({ url, expected }) => {
		// GIVEN
		const testSubject = monthKeyFromArchive;

		// WHEN
		const result = testSubject(url);

		// THEN
		expect(result).toBe(expected);
	});
});

describe("currentMonthKey", () => {
	const cases: { name: string; date: Date; expected: string }[] = [
		{ name: "a single digit month", date: new Date("2026-01-15T12:00:00Z"), expected: "2026-01" },
		{ name: "a two digit month", date: new Date("2026-11-01T00:00:00Z"), expected: "2026-11" },
		{
			name: "the last day of the year",
			date: new Date("2026-12-31T23:30:00Z"),
			expected: "2026-12"
		}
	];

	it.each(cases)("formats $name", ({ date, expected }) => {
		// GIVEN
		const testSubject = currentMonthKey;

		// WHEN
		const result = testSubject(date);

		// THEN
		expect(result).toBe(expected);
	});

	it("defaults to the current date", () => {
		// GIVEN
		vi.useFakeTimers();
		vi.setSystemTime(new Date("2026-07-04T10:00:00Z"));
		const testSubject = currentMonthKey;

		// WHEN
		const result = testSubject();

		// THEN
		expect(result).toBe("2026-07");
	});
});
