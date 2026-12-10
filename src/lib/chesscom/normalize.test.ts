import { describe, expect, it } from "vite-plus/test";
import type { RawGame } from "./types";
import { RESULT_CODES } from "./types";
import { parsePgn, toGame, toGames } from "./normalize";

const WHITE = "erik";
const BLACK = "opponent";

const pgnFrom = ({
	headers = {},
	body = ""
}: {
	headers?: Record<string, string>;
	body?: string;
}) => {
	const headerBlock = Object.entries(headers)
		.map(([key, value]) => `[${key} "${value}"]`)
		.join("\n");
	return headerBlock ? `${headerBlock}\n\n${body}` : body;
};

/** Two plies: white e4, black e5. */
const PLAIN_BODY = "1. e4 e5";

/** Clocked body: white 178s, black 177s, white 175s, black 174s, white 170s, black 169s. */
const CLOCKED_BODY =
	"1. e4 { [%clk 0:02:58] } e5 { [%clk 0:02:57] } 2. Nf3 { [%clk 0:02:55] } Nc6 { [%clk 0:02:54] } 3. Bb5 { [%clk 0:02:50] } a6 { [%clk 0:02:49] }";

const rawGame = (overrides: Partial<RawGame> = {}): RawGame => ({
	url: "https://www.chess.com/game/live/1",
	pgn: pgnFrom({ body: PLAIN_BODY }),
	time_control: "180+2",
	end_time: 1_700_000_000,
	rated: true,
	uuid: "uuid-1",
	time_class: "blitz",
	rules: "chess",
	white: { rating: 1510, result: "win", username: WHITE },
	black: { rating: 1490, result: "resigned", username: BLACK },
	...overrides
});

describe("parsePgn", () => {
	it("extracts every header", () => {
		// GIVEN
		const pgn = pgnFrom({
			headers: {
				Event: "Live Chess",
				Site: "Chess.com",
				Termination: "Normal",
				ECO: "C20",
				ECOUrl: "https://www.chess.com/openings/Kings-Pawn-Opening",
				SetUp: "1"
			},
			body: PLAIN_BODY
		});
		const testSubject = parsePgn;

		// WHEN
		const result = testSubject(pgn);

		// THEN
		expect(result.headers).toEqual({
			Event: "Live Chess",
			Site: "Chess.com",
			Termination: "Normal",
			ECO: "C20",
			ECOUrl: "https://www.chess.com/openings/Kings-Pawn-Opening",
			SetUp: "1"
		});
	});

	it("reads the move list after the header block", () => {
		// GIVEN
		const testSubject = parsePgn;

		// WHEN
		const result = testSubject(pgnFrom({ headers: { Event: "Live Chess" }, body: PLAIN_BODY }));

		// THEN
		expect(result.moves).toEqual(["e4", "e5"]);
	});

	it("strips move comments", () => {
		// GIVEN
		const testSubject = parsePgn;

		// WHEN
		const result = testSubject("1. e4 { a sharp start } e5 { the reply }");

		// THEN
		expect(result.moves).toEqual(["e4", "e5"]);
	});

	it("strips nested variations", () => {
		// GIVEN
		const testSubject = parsePgn;

		// WHEN
		const result = testSubject("1. e4 e5 ( 1... c5 2. Nf3 ( 2. d4 ) ) 2. Nf3");

		// THEN
		expect(result.moves).toEqual(["e4", "e5", "Nf3"]);
	});

	it("caps the variation stripping at five passes", () => {
		// GIVEN
		const sixLevels = `${"(".repeat(6)}${")".repeat(6)}`;
		const testSubject = parsePgn;

		// WHEN
		const result = testSubject(`1. e4 ${sixLevels}`);

		// THEN
		expect(result.moves).toEqual(["e4", "(", ")"]);
	});

	it("stops when an opening parenthesis is never closed", () => {
		// GIVEN
		const testSubject = parsePgn;

		// WHEN
		const result = testSubject("1. e4 ( 2. d4");

		// THEN
		expect(result.moves).toEqual(["e4", "(", "d4"]);
	});

	it("removes nags and move numbers", () => {
		// GIVEN
		const testSubject = parsePgn;

		// WHEN
		const result = testSubject("1. e4 $1 e5 $14 2. Nf3 2... Nc6");

		// THEN
		expect(result.moves).toEqual(["e4", "e5", "Nf3", "Nc6"]);
	});

	const resultTokens = ["1-0", "0-1", "1/2-1/2", "*"];
	it.each(resultTokens)("drops the %s result token", (token) => {
		// GIVEN
		const testSubject = parsePgn;

		// WHEN
		const result = testSubject(`1. e4 e5 ${token}`);

		// THEN
		expect(result.moves).toEqual(["e4", "e5"]);
	});

	it("parses clock comments with decimals and hours", () => {
		// GIVEN
		const testSubject = parsePgn;

		// WHEN
		const result = testSubject(
			pgnFrom({ body: "1. e4 { [%clk 1:02:03] } e5 { [%clk 0:00:09.5] }" })
		);

		// THEN
		expect(result.clocks).toEqual([3723, 9.5]);
	});

	it("returns empty structures for an empty pgn", () => {
		// GIVEN
		const testSubject = parsePgn;

		// WHEN
		const result = testSubject("");

		// THEN
		expect(result).toEqual({ headers: {}, moves: [], clocks: [] });
	});
});

describe("toGame", () => {
	it("normalises a white win with accuracies, clocks and an opening", () => {
		// GIVEN
		const testSubject = toGame;

		// WHEN
		const result = testSubject(
			rawGame({
				accuracies: { white: 83.44, black: 71.26 },
				pgn: pgnFrom({
					headers: {
						Termination: "Normal",
						ECO: "C20",
						ECOUrl: "https://www.chess.com/openings/Kings-Pawn-Opening"
					},
					body: CLOCKED_BODY
				})
			}),
			WHITE
		);

		// THEN
		expect(result).toMatchObject({
			id: "uuid-1",
			url: "https://www.chess.com/game/live/1",
			playedAt: 1_700_000_000_000,
			timeClass: "blitz",
			timeControl: "180+2",
			rated: true,
			color: "white",
			outcome: "win",
			myRating: 1510,
			opponent: BLACK,
			opponentRating: 1490,
			myAccuracy: 83.4,
			opponentAccuracy: 71.3,
			opening: "Kings Pawn Opening",
			eco: "C20",
			plyCount: 6,
			moves: ["e4", "e5", "Nf3", "Nc6", "Bb5", "a6"],
			customStart: false,
			termination: "Normal",
			flagged: false,
			finalClock: 170
		});
		expect(result.secondsPerMove).toBeCloseTo(10 / 3);
	});

	it("normalises a black draw and swaps the accuracies", () => {
		// GIVEN
		const testSubject = toGame;

		// WHEN
		const result = testSubject(
			rawGame({
				accuracies: { white: 60, black: 90 },
				pgn: pgnFrom({
					headers: { Termination: "Normal" },
					body: "1. e4 { [%clk 0:02:58] } e5 { [%clk 0:02:57] }"
				}),
				white: { rating: 1510, result: "agreed", username: WHITE },
				black: { rating: 1490, result: "agreed", username: BLACK }
			}),
			BLACK
		);

		// THEN
		expect(result).toMatchObject({
			color: "black",
			outcome: "draw",
			myRating: 1490,
			opponent: WHITE,
			opponentRating: 1510,
			myAccuracy: 90,
			opponentAccuracy: 60,
			flagged: false,
			finalClock: 177
		});
	});

	it("matches the player regardless of the username case", () => {
		// GIVEN
		const testSubject = toGame;

		// WHEN
		const result = testSubject(rawGame(), "ERIK");

		// THEN
		expect(result.color).toBe("white");
	});

	it("treats a player missing from either side as black", () => {
		// GIVEN
		const testSubject = toGame;

		// WHEN
		const result = testSubject(rawGame(), "someone-else");

		// THEN
		expect(result.color).toBe("black");
		expect(result.outcome).toBe("loss");
	});

	const drawCodes = [...RESULT_CODES.draw];
	it.each(drawCodes)("maps the %s code to a draw", (code) => {
		// GIVEN
		const testSubject = toGame;

		// WHEN
		const result = testSubject(
			rawGame({ white: { rating: 1500, result: code, username: WHITE } }),
			WHITE
		);

		// THEN
		expect(result.outcome).toBe("draw");
	});

	it.each(["resigned", "checkmated", "timeout"])("maps the %s code to a loss", (code) => {
		// GIVEN
		const testSubject = toGame;

		// WHEN
		const result = testSubject(
			rawGame({ white: { rating: 1500, result: code, username: WHITE } }),
			WHITE
		);

		// THEN
		expect(result.outcome).toBe("loss");
	});

	const timeClassCases: { name: string; value: string; expected: string }[] = [
		{ name: "bullet", value: "bullet", expected: "bullet" },
		{ name: "blitz", value: "blitz", expected: "blitz" },
		{ name: "rapid", value: "rapid", expected: "rapid" },
		{ name: "daily", value: "daily", expected: "daily" },
		{ name: "an unknown class", value: "chess960", expected: "rapid" }
	];
	it.each(timeClassCases)("reads $name as $expected", ({ value, expected }) => {
		// GIVEN
		const testSubject = toGame;

		// WHEN
		const result = testSubject(rawGame({ time_class: value }), WHITE);

		// THEN
		expect(result.timeClass).toBe(expected);
	});

	const flaggedCases: {
		name: string;
		result: string;
		headers: Record<string, string>;
		outcome: "loss" | "win";
		expected: boolean;
	}[] = [
		{
			name: "a timeout with no termination header",
			result: "timeout",
			headers: {},
			outcome: "loss",
			expected: true
		},
		{
			name: "a time forfeit termination",
			result: "resigned",
			headers: { Termination: "Time forfeit" },
			outcome: "loss",
			expected: true
		},
		{
			name: "a normal resignation",
			result: "resigned",
			headers: { Termination: "Normal" },
			outcome: "loss",
			expected: false
		},
		{
			name: "a win on time",
			result: "win",
			headers: { Termination: "Time forfeit" },
			outcome: "win",
			expected: false
		}
	];
	it.each(flaggedCases)("flags $name as $expected", ({ result, headers, expected }) => {
		// GIVEN
		const testSubject = toGame;

		// WHEN
		const game = testSubject(
			rawGame({
				pgn: pgnFrom({ headers, body: PLAIN_BODY }),
				white: { rating: 1500, result, username: WHITE }
			}),
			WHITE
		);

		// THEN
		expect(game.flagged).toBe(expected);
	});

	const customStartCases: { name: string; headers: Record<string, string>; expected: boolean }[] = [
		{ name: "a setup position", headers: { SetUp: "1" }, expected: true },
		{ name: "a standard game", headers: {}, expected: false },
		{ name: "an explicit no-setup flag", headers: { SetUp: "0" }, expected: false }
	];
	it.each(customStartCases)("reads $name as custom start $expected", ({ headers, expected }) => {
		// GIVEN
		const testSubject = toGame;

		// WHEN
		const result = testSubject(rawGame({ pgn: pgnFrom({ headers, body: PLAIN_BODY }) }), WHITE);

		// THEN
		expect(result.customStart).toBe(expected);
	});

	it("falls back to the eco header when there is no eco url", () => {
		// GIVEN
		const testSubject = toGame;

		// WHEN
		const result = testSubject(
			rawGame({ pgn: pgnFrom({ headers: { ECO: "B20" }, body: PLAIN_BODY }) }),
			WHITE
		);

		// THEN
		expect(result.eco).toBe("B20");
		expect(result.opening).toBe("B20");
	});

	it("reports no opening when the eco url has no slug", () => {
		// GIVEN
		const testSubject = toGame;

		// WHEN
		const result = testSubject(
			rawGame({ pgn: pgnFrom({ headers: { ECOUrl: "/" }, body: PLAIN_BODY }) }),
			WHITE
		);

		// THEN
		expect(result.opening).toBeNull();
		expect(result.eco).toBeNull();
	});

	it("reports no opening and no termination when the headers are missing", () => {
		// GIVEN
		const testSubject = toGame;

		// WHEN
		const result = testSubject(rawGame(), WHITE);

		// THEN
		expect(result.opening).toBeNull();
		expect(result.eco).toBeNull();
		expect(result.termination).toBeNull();
		expect(result.myAccuracy).toBeNull();
		expect(result.opponentAccuracy).toBeNull();
	});

	const clockCases: {
		name: string;
		body: string;
		timeControl: string;
		username: string;
		secondsPerMove: number | null;
		finalClock: number | null;
	}[] = [
		{
			name: "no clock comments at all",
			body: PLAIN_BODY,
			timeControl: "180+2",
			username: WHITE,
			secondsPerMove: null,
			finalClock: null
		},
		{
			name: "a first clock at zero",
			body: "1. e4 { [%clk 0:00:00] } e5 { [%clk 0:02:57] }",
			timeControl: "180+2",
			username: WHITE,
			secondsPerMove: null,
			finalClock: 0
		},
		{
			name: "only negative deltas",
			body: "1. e4 { [%clk 0:01:10] } e5 { [%clk 0:01:11] }",
			timeControl: "60",
			username: WHITE,
			secondsPerMove: null,
			finalClock: 70
		},
		{
			name: "one negative delta that is dropped",
			body: "1. e4 { [%clk 0:02:58] } e5 { [%clk 0:01:00] } 2. Nf3 { [%clk 0:03:10] }",
			timeControl: "180+2",
			username: WHITE,
			secondsPerMove: 2,
			finalClock: 190
		},
		{
			name: "a non numeric time control",
			body: "1. e4 { [%clk 0:00:30] } e5 { [%clk 0:00:20] }",
			timeControl: "abc",
			username: WHITE,
			secondsPerMove: null,
			finalClock: 30
		},
		{
			name: "a black game with no black clock",
			body: "1. e4 { [%clk 0:02:58] }",
			timeControl: "180+2",
			username: BLACK,
			secondsPerMove: null,
			finalClock: null
		}
	];
	it.each(clockCases)("derives the clock metrics for $name", (testCase) => {
		// GIVEN
		const testSubject = toGame;

		// WHEN
		const result = testSubject(
			rawGame({
				pgn: pgnFrom({ body: testCase.body }),
				time_control: testCase.timeControl
			}),
			testCase.username
		);

		// THEN
		expect({ secondsPerMove: result.secondsPerMove, finalClock: result.finalClock }).toEqual({
			secondsPerMove: testCase.secondsPerMove,
			finalClock: testCase.finalClock
		});
	});
});

describe("toGames", () => {
	it("maps every game and sorts the newest first", () => {
		// GIVEN
		const older = rawGame({ uuid: "older", end_time: 1_700_000_000 });
		const newer = rawGame({ uuid: "newer", end_time: 1_700_000_100 });
		const testSubject = toGames;

		// WHEN
		const result = testSubject([older, newer], WHITE);

		// THEN
		expect(result.map((game) => game.id)).toEqual(["newer", "older"]);
	});

	it("returns an empty list for an empty input", () => {
		// GIVEN
		const testSubject = toGames;

		// WHEN
		const result = testSubject([], WHITE);

		// THEN
		expect(result).toEqual([]);
	});
});
