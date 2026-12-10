import { describe, expect, it } from "vite-plus/test";
import type { Game } from "./chesscom/types";
import { analysisLink, LICHESS_ANALYSIS, lichessAnalysisUrl } from "./lichess";

const MAX_URL_LENGTH = 1800;
const LONG_ENOUGH_TO_OVERFLOW = "a".repeat(50);

const game = (overrides: Partial<Game> = {}): Game => ({
	id: "game-1",
	url: "https://www.chess.com/game/live/1",
	playedAt: 0,
	timeClass: "blitz",
	timeControl: "180+2",
	rated: true,
	color: "white",
	outcome: "win",
	myRating: 1500,
	opponent: "opponent",
	opponentRating: 1500,
	myAccuracy: null,
	opponentAccuracy: null,
	opening: null,
	eco: null,
	plyCount: 0,
	moves: [],
	customStart: false,
	termination: null,
	flagged: false,
	secondsPerMove: null,
	finalClock: null,
	...overrides
});

describe("lichessAnalysisUrl", () => {
	it("returns null when there are no moves", () => {
		// GIVEN
		const testSubject = lichessAnalysisUrl;

		// WHEN
		const result = testSubject([]);

		// THEN
		expect(result).toBeNull();
	});

	it("joins the moves with underscores and appends the ply anchor", () => {
		// GIVEN
		const testSubject = lichessAnalysisUrl;

		// WHEN
		const result = testSubject(["e4", "e5", "Nf3"]);

		// THEN
		expect(result).toBe(`${LICHESS_ANALYSIS}e4_e5_Nf3#3`);
	});

	it("uses an explicit ply when given", () => {
		// GIVEN
		const testSubject = lichessAnalysisUrl;

		// WHEN
		const result = testSubject(["e4", "e5"], 1);

		// THEN
		expect(result).toBe(`${LICHESS_ANALYSIS}e4_e5#1`);
	});

	it("encodes a mating hash so it cannot start the fragment", () => {
		// GIVEN
		const testSubject = lichessAnalysisUrl;

		// WHEN
		const result = testSubject(["Qh7#", "Kh8"]);

		// THEN
		expect(result).toBe(`${LICHESS_ANALYSIS}Qh7%23_Kh8#2`);
	});

	it("encodes a check symbol so it cannot decode as a space", () => {
		// GIVEN
		const testSubject = lichessAnalysisUrl;

		// WHEN
		const result = testSubject(["Bc4+", "d6"]);

		// THEN
		expect(result).toBe(`${LICHESS_ANALYSIS}Bc4%2B_d6#2`);
	});

	it("returns null when the encoded link would overflow", () => {
		// GIVEN
		const moves = Array.from({ length: 40 }, () => LONG_ENOUGH_TO_OVERFLOW);
		const testSubject = lichessAnalysisUrl;

		// WHEN
		const result = testSubject(moves);

		// THEN
		expect(moves.join("_").length + LICHESS_ANALYSIS.length).toBeGreaterThan(MAX_URL_LENGTH);
		expect(result).toBeNull();
	});
});

describe("analysisLink", () => {
	it("sends a custom start game to chess.com", () => {
		// GIVEN
		const gameUrl = "https://www.chess.com/game/live/42";
		const testSubject = analysisLink;

		// WHEN
		const result = testSubject(game({ url: gameUrl, customStart: true, moves: ["e4"] }));

		// THEN
		expect(result).toEqual({ href: gameUrl, direct: false });
	});

	it("builds a direct link from the move list", () => {
		// GIVEN
		const testSubject = analysisLink;

		// WHEN
		const result = testSubject(game({ moves: ["e4", "e5"], plyCount: 2 }));

		// THEN
		expect(result).toEqual({ href: `${LICHESS_ANALYSIS}e4_e5#2`, direct: true });
	});

	it("falls back to chess.com when the game has no moves", () => {
		// GIVEN
		const gameUrl = "https://www.chess.com/game/live/7";
		const testSubject = analysisLink;

		// WHEN
		const result = testSubject(game({ url: gameUrl, moves: [], plyCount: 0 }));

		// THEN
		expect(result).toEqual({ href: gameUrl, direct: false });
	});

	it("falls back to chess.com when the move list is too long", () => {
		// GIVEN
		const gameUrl = "https://www.chess.com/game/live/7";
		const moves = Array.from({ length: 40 }, () => LONG_ENOUGH_TO_OVERFLOW);
		const testSubject = analysisLink;

		// WHEN
		const result = testSubject(game({ url: gameUrl, moves, plyCount: moves.length }));

		// THEN
		expect(result).toEqual({ href: gameUrl, direct: false });
	});
});
