import { beforeEach, describe, expect, it } from "vite-plus/test";
import type { Game, Outcome } from "@/lib/chesscom/types";
import { makeGame } from "@/test/fixtures";
import {
	MAX_SUGGESTIONS,
	MIN_OPENING_GAMES,
	MIN_TOTAL_GAMES,
	matchOpening,
	recommendOpenings
} from "./recommend";
import type { Opening } from "./types";

const DRAW_SCORE_PERCENT = 12.5;
const HALF_SCORE = 50;
const NO_GAMES = 0;

const makeOpening = (id: string, name: string): Opening => ({
	id,
	eco: "A00",
	name,
	pgn: "1. e4",
	uci: "e2e4",
	epd: "test-epd"
});

const SICILIAN = makeOpening("b20-sicilian-defense", "Sicilian Defense");
const SICILIAN_NAJDORF = makeOpening("b90-sicilian-defense-najdorf", "Sicilian Defense Najdorf");
const ITALIAN = makeOpening("c50-italian-game", "Italian Game");
const KINGS_INDIAN = makeOpening("e60-kings-indian-defense", "Kings Indian Defense");
const GRUNFELD = makeOpening("d80-grunfeld-defense", "Grunfeld Defense");
const FRENCH_DEFENSES = makeOpening("c00-french-defenses", "French Defenses");

let nextGameId = 0;

function game(opening: string | null, outcome: Outcome): Game {
	nextGameId += 1;
	return makeGame({ id: `game-${nextGameId}`, opening, outcome });
}

function gamesFor(opening: string | null, outcomes: readonly Outcome[]): Game[] {
	return outcomes.map((outcome) => game(opening, outcome));
}

beforeEach(() => {
	nextGameId = 0;
});

describe("matchOpening", () => {
	const MATCH_CASES: readonly {
		name: string;
		gameOpening: string | null;
		openings: readonly Opening[];
		expected: Opening | null;
	}[] = [
		{
			name: "a null opening name",
			gameOpening: null,
			openings: [SICILIAN_NAJDORF],
			expected: null
		},
		{
			name: "an empty opening name",
			gameOpening: "",
			openings: [SICILIAN_NAJDORF],
			expected: null
		},
		{
			name: "a whitespace-only opening name",
			gameOpening: "   ",
			openings: [SICILIAN_NAJDORF],
			expected: null
		},
		{
			name: "an exact match",
			gameOpening: "Sicilian Defense Najdorf",
			openings: [SICILIAN_NAJDORF],
			expected: SICILIAN_NAJDORF
		},
		{
			name: "different casing",
			gameOpening: "SICILIAN defense NAJDORF",
			openings: [SICILIAN_NAJDORF],
			expected: SICILIAN_NAJDORF
		},
		{
			name: "punctuation between words",
			gameOpening: "Sicilian: Defense, Najdorf!",
			openings: [SICILIAN_NAJDORF],
			expected: SICILIAN_NAJDORF
		},
		{
			name: "a straight apostrophe",
			gameOpening: "King's Indian Defense",
			openings: [KINGS_INDIAN],
			expected: KINGS_INDIAN
		},
		{
			name: "a curly apostrophe",
			gameOpening: "King\u2019s Indian Defense",
			openings: [KINGS_INDIAN],
			expected: KINGS_INDIAN
		},
		{
			name: "a backtick apostrophe",
			gameOpening: "King`s Indian Defense",
			openings: [KINGS_INDIAN],
			expected: KINGS_INDIAN
		},
		{
			name: "diacritics in the game name",
			gameOpening: "Gr\u00fcnfeld Defense",
			openings: [GRUNFELD],
			expected: GRUNFELD
		},
		{
			name: "diacritics in the opening name",
			gameOpening: "Grunfeld Defense",
			openings: [makeOpening("d80-grunfeld-defense", "Gr\u00fcnfeld Defense")],
			expected: makeOpening("d80-grunfeld-defense", "Gr\u00fcnfeld Defense")
		},
		{
			name: "British spelling in the game name",
			gameOpening: "Sicilian Defence Najdorf",
			openings: [SICILIAN_NAJDORF],
			expected: SICILIAN_NAJDORF
		},
		{
			name: "British plural spelling in the game name",
			gameOpening: "French Defences",
			openings: [FRENCH_DEFENSES],
			expected: FRENCH_DEFENSES
		},
		{
			name: "a game name longer than the opening name",
			gameOpening: "Sicilian Defense Najdorf Extended",
			openings: [SICILIAN],
			expected: SICILIAN
		},
		{
			name: "a game name shorter than the opening name",
			gameOpening: "Sicilian Defense",
			openings: [SICILIAN_NAJDORF],
			expected: SICILIAN_NAJDORF
		},
		{
			name: "a token mismatch after a shared token",
			gameOpening: "Sicilian Variation",
			openings: [SICILIAN],
			expected: null
		},
		{
			name: "no shared prefix",
			gameOpening: "Italian Game",
			openings: [SICILIAN],
			expected: null
		},
		{
			name: "an empty openings list",
			gameOpening: "Sicilian Defense",
			openings: [],
			expected: null
		},
		{
			name: "an opening with an empty name in the list",
			gameOpening: "Sicilian Defense",
			openings: [makeOpening("empty", ""), SICILIAN],
			expected: SICILIAN
		}
	];

	it.each(MATCH_CASES)("handles $name", ({ gameOpening, openings, expected }) => {
		const testSubject = matchOpening(gameOpening, openings);

		expect(testSubject).toEqual(expected);
	});

	const LONG_NAJDORF = makeOpening("long", "Sicilian Defense Najdorf Extended");
	const SHORT_NAJDORF = makeOpening("short", "Sicilian Defense");
	const CLOSE_EXTRA = makeOpening("close", "Sicilian Defense Najdorf");
	const WIDE_EXTRA = makeOpening("wide", "Sicilian Defense Najdorf Extended");
	const ID_A = makeOpening("a-id", "Sicilian Defense Najdorf");
	const ID_Z = makeOpening("z-id", "Sicilian Defense Najdorf");

	const TIE_CASES: readonly {
		name: string;
		gameOpening: string;
		openings: readonly Opening[];
		expectedId: string;
	}[] = [
		{
			name: "prefers the longer shared prefix when the long opening comes first",
			gameOpening: "Sicilian Defense Najdorf",
			openings: [LONG_NAJDORF, SHORT_NAJDORF],
			expectedId: LONG_NAJDORF.id
		},
		{
			name: "prefers the longer shared prefix when the long opening comes last",
			gameOpening: "Sicilian Defense Najdorf",
			openings: [SHORT_NAJDORF, LONG_NAJDORF],
			expectedId: LONG_NAJDORF.id
		},
		{
			name: "prefers fewer extra tokens when the closer opening comes first",
			gameOpening: "Sicilian Defense",
			openings: [CLOSE_EXTRA, WIDE_EXTRA],
			expectedId: CLOSE_EXTRA.id
		},
		{
			name: "prefers fewer extra tokens when the closer opening comes last",
			gameOpening: "Sicilian Defense",
			openings: [WIDE_EXTRA, CLOSE_EXTRA],
			expectedId: CLOSE_EXTRA.id
		},
		{
			name: "breaks a full tie by lower id when the lower id comes last",
			gameOpening: "Sicilian Defense Najdorf",
			openings: [ID_Z, ID_A],
			expectedId: ID_A.id
		},
		{
			name: "breaks a full tie by lower id when the lower id comes first",
			gameOpening: "Sicilian Defense Najdorf",
			openings: [ID_A, ID_Z],
			expectedId: ID_A.id
		}
	];

	it.each(TIE_CASES)("$name", ({ gameOpening, openings, expectedId }) => {
		const testSubject = matchOpening(gameOpening, openings);

		expect(testSubject?.id).toBe(expectedId);
	});
});

describe("recommendOpenings", () => {
	it("reports too few games below the threshold", () => {
		const games = gamesFor(
			SICILIAN.name,
			Array.from({ length: MIN_TOTAL_GAMES - 1 }, () => "loss")
		);

		const testSubject = recommendOpenings(games, [SICILIAN]);

		expect(testSubject).toEqual({
			status: "too-few-games",
			totalGames: MIN_TOTAL_GAMES - 1
		});
	});

	it("reports too few games with an empty history", () => {
		const testSubject = recommendOpenings([], [SICILIAN]);

		expect(testSubject).toEqual({ status: "too-few-games", totalGames: NO_GAMES });
	});

	it("reports no match when games have no opening or none matches", () => {
		const games = [
			...gamesFor(
				null,
				Array.from({ length: MIN_TOTAL_GAMES / 2 }, () => "win" as const)
			),
			...gamesFor(
				"Unknown Opening",
				Array.from({ length: MIN_TOTAL_GAMES / 2 }, () => "win" as const)
			)
		];

		const testSubject = recommendOpenings(games, [SICILIAN]);

		expect(testSubject).toEqual({ status: "no-match", totalGames: MIN_TOTAL_GAMES });
	});

	it("reports none weak when openings score evenly or lack sample", () => {
		const games = [
			...gamesFor(SICILIAN.name, ["win", "draw", "loss"]),
			...gamesFor(ITALIAN.name, ["loss", "loss"]),
			...gamesFor(
				KINGS_INDIAN.name,
				Array.from({ length: 14 }, () => "win" as const)
			),
			...gamesFor("Unknown Opening", ["loss"])
		];

		const testSubject = recommendOpenings(games, [SICILIAN, ITALIAN, KINGS_INDIAN]);

		expect(testSubject).toEqual({ status: "none-weak", totalGames: MIN_TOTAL_GAMES });
	});

	it("ranks weak openings by need, then games, then id, and keeps at most three", () => {
		const gamma = makeOpening("g-gamma", "Gamma");
		const delta = makeOpening("d-delta", "Delta");
		const alpha = makeOpening("a-alpha", "Alpha");
		const beta = makeOpening("b-beta", "Beta");
		const tiny = makeOpening("t-tiny", "Tiny");
		const strong = makeOpening("s-strong", "Strong");
		const games = [
			...gamesFor(gamma.name, ["loss", "loss", "loss", "loss"]),
			...gamesFor(delta.name, ["loss", "loss", "loss", "draw"]),
			...gamesFor(alpha.name, ["loss", "loss", "loss"]),
			...gamesFor(beta.name, ["loss", "loss", "loss"]),
			...gamesFor(tiny.name, ["loss", "loss"]),
			...gamesFor(
				strong.name,
				Array.from({ length: 6 }, () => "win" as const)
			),
			...gamesFor("Unknown Opening", ["loss"])
		];

		const testSubject = recommendOpenings(games, [gamma, delta, alpha, beta, tiny, strong]);

		expect(testSubject).toEqual({
			status: "suggestions",
			totalGames: games.length,
			suggestions: [
				{
					opening: gamma,
					games: 4,
					score: 0,
					need: 4 * HALF_SCORE
				},
				{
					opening: delta,
					games: 4,
					score: DRAW_SCORE_PERCENT,
					need: 4 * (HALF_SCORE - DRAW_SCORE_PERCENT)
				},
				{
					opening: alpha,
					games: MIN_OPENING_GAMES,
					score: 0,
					need: MIN_OPENING_GAMES * HALF_SCORE
				}
			]
		});
		expect(testSubject.status === "suggestions" && testSubject.suggestions).toHaveLength(
			MAX_SUGGESTIONS
		);
	});
});
