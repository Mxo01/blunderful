import { describe, expect, it } from "vite-plus/test";
import {
	buildOpeningSteps,
	expectedMove,
	firstMoveFen,
	isLearnerTurn,
	positionEpd,
	type OpeningStep
} from "./context";
import type { Opening, OpeningSide } from "./types";

const STANDARD_START_FEN = "rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1";
const STANDARD_START_EPD = "rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq -";
const AFTER_E4_FEN = "rnbqkbnr/pppppppp/8/8/4P3/8/PPPP1PPP/RNBQKBNR b KQkq - 0 1";
const AFTER_E4_EPD = "rnbqkbnr/pppppppp/8/8/4P3/8/PPPP1PPP/RNBQKBNR b KQkq -";
const AFTER_E5_FEN = "rnbqkbnr/pppp1ppp/8/4p3/4P3/8/PPPP1PPP/RNBQKBNR w KQkq - 0 2";
const AFTER_E5_EPD = "rnbqkbnr/pppp1ppp/8/4p3/4P3/8/PPPP1PPP/RNBQKBNR w KQkq -";
const AFTER_NF3_FEN = "rnbqkbnr/pppp1ppp/8/4p3/4P3/5N2/PPPP1PPP/RNBQKB1R b KQkq - 1 2";
const AFTER_NF3_EPD = "rnbqkbnr/pppp1ppp/8/4p3/4P3/5N2/PPPP1PPP/RNBQKB1R b KQkq -";
const AFTER_NF6_FROM_BLACK_START_FEN = "rnbqkb1r/pppppppp/5n2/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 1 2";
const LEGAL_EP_FEN = "rnbqkbnr/ppp1p1pp/8/3pPp2/8/8/PPPP1PPP/RNBQKBNR w KQkq f6 0 3";
const LEGAL_EP_EPD = "rnbqkbnr/ppp1p1pp/8/3pPp2/8/8/PPPP1PPP/RNBQKBNR w KQkq f6";
const DROPPED_EP_FEN = "rnbqkbnr/pppppppp/8/8/4P3/8/PPPP1PPP/RNBQKBNR b KQkq e3 0 1";
const DROPPED_EP_EPD = "rnbqkbnr/pppppppp/8/8/4P3/8/PPPP1PPP/RNBQKBNR b KQkq -";
const PINNED_EP_FEN = "4k3/8/8/3pP3/K6r/8/8/8 w - d6 0 1";
const PINNED_EP_EPD = "4k3/8/8/3pP3/K6r/8/8/8 w - -";
const MALFORMED_FEN_WITH_SPACES = "  not   a fen  ";
const MALFORMED_FEN_WITH_SPACES_EPD = "not a fen";
const MALFORMED_FEN_WITH_MANY_FIELDS = "a b c d e f g";
const MALFORMED_FEN_WITH_MANY_FIELDS_EPD = "a b c d";

const WHITE = "white" as const;
const BLACK = "black" as const;

const ITALIAN_PGN = "1. e4 e5 2. Nf3 Nc6 3. Bc4";
const SHORT_PGN = "1. e4 e5 2. Nf3";
const CAPTURE_PGN = "1. e4 d5 2. exd5";
const BLACK_FIRST_PGN = "1... Nf6";
const ILLEGAL_PGN = "1. e4 e5 2. Ke3";
const ILLEGAL_SAN = "Ke3";
const MALFORMED_FIRST_MOVE_PGN = "1. Qh5";
const EMPTY_PGN = "";

const makeOpening = (overrides: Partial<Opening> = {}): Opening => ({
	id: "c50-italian-game",
	eco: "C50",
	name: "Italian Game",
	pgn: ITALIAN_PGN,
	uci: "e2e4 e7e5 g1f3 b8c6 f1c4",
	epd: "r1bqkbnr/pppp1ppp/2n5/4p3/2B1P3/5N2/PPPP1PPP/RNBQK2R b KQkq -",
	...overrides
});

const thrownBy = (action: () => unknown): Error => {
	try {
		action();
	} catch (error) {
		if (error instanceof Error) return error;
		throw error;
	}
	throw new Error("Expected the action to throw");
};

const FIRST_MOVE_FEN_CASES: readonly {
	name: string;
	pgn: string;
	expected: string;
}[] = [
	{ name: "a white first move", pgn: ITALIAN_PGN, expected: AFTER_E4_FEN },
	{ name: "a black first move", pgn: BLACK_FIRST_PGN, expected: AFTER_NF6_FROM_BLACK_START_FEN },
	{
		name: "a first move illegal for both sides",
		pgn: MALFORMED_FIRST_MOVE_PGN,
		expected: STANDARD_START_FEN
	},
	{ name: "an empty line", pgn: EMPTY_PGN, expected: STANDARD_START_FEN },
	{ name: "a whitespace-only line", pgn: "   ", expected: STANDARD_START_FEN }
];

const POSITION_EPD_CASES: readonly { name: string; fen: string; expected: string }[] = [
	{ name: "the standard start position", fen: STANDARD_START_FEN, expected: STANDARD_START_EPD },
	{ name: "a position without en passant", fen: AFTER_E4_FEN, expected: AFTER_E4_EPD },
	{ name: "a legal en passant capture", fen: LEGAL_EP_FEN, expected: LEGAL_EP_EPD },
	{
		name: "an en passant square no pawn can capture",
		fen: DROPPED_EP_FEN,
		expected: DROPPED_EP_EPD
	},
	{ name: "an en passant capture pinned to the king", fen: PINNED_EP_FEN, expected: PINNED_EP_EPD },
	{
		name: "a malformed fen with irregular spaces",
		fen: MALFORMED_FEN_WITH_SPACES,
		expected: MALFORMED_FEN_WITH_SPACES_EPD
	},
	{
		name: "a malformed fen with more than four fields",
		fen: MALFORMED_FEN_WITH_MANY_FIELDS,
		expected: MALFORMED_FEN_WITH_MANY_FIELDS_EPD
	}
];

const LEARNER_TURN_CASES: readonly {
	side: OpeningSide;
	stepIndex: number;
	expected: boolean;
}[] = [
	{ side: WHITE, stepIndex: 0, expected: true },
	{ side: WHITE, stepIndex: 1, expected: false },
	{ side: WHITE, stepIndex: 2, expected: true },
	{ side: BLACK, stepIndex: 0, expected: false },
	{ side: BLACK, stepIndex: 1, expected: true },
	{ side: BLACK, stepIndex: 2, expected: false },
	{ side: BLACK, stepIndex: 3, expected: true }
];

describe("buildOpeningSteps", () => {
	it("builds every step with its move, position and narration details", () => {
		// GIVEN
		const testSubject = buildOpeningSteps;
		const opening = makeOpening({ pgn: SHORT_PGN });

		// WHEN
		const result = testSubject(opening);

		// THEN
		const expected: OpeningStep[] = [
			{
				index: 0,
				moveNumber: 1,
				side: WHITE,
				san: "e4",
				from: "e2",
				to: "e4",
				piece: "pawn",
				captured: null,
				fenBefore: STANDARD_START_FEN,
				fenAfter: AFTER_E4_FEN,
				epdAfter: AFTER_E4_EPD,
				text: "White plays e4: pawn from e2 to e4."
			},
			{
				index: 1,
				moveNumber: 1,
				side: BLACK,
				san: "e5",
				from: "e7",
				to: "e5",
				piece: "pawn",
				captured: null,
				fenBefore: AFTER_E4_FEN,
				fenAfter: AFTER_E5_FEN,
				epdAfter: AFTER_E5_EPD,
				text: "Black plays e5: pawn from e7 to e5."
			},
			{
				index: 2,
				moveNumber: 2,
				side: WHITE,
				san: "Nf3",
				from: "g1",
				to: "f3",
				piece: "knight",
				captured: null,
				fenBefore: AFTER_E5_FEN,
				fenAfter: AFTER_NF3_FEN,
				epdAfter: AFTER_NF3_EPD,
				text: "White plays Nf3: knight from g1 to f3."
			}
		];
		expect(result).toEqual(expected);
	});

	it("names the captured piece in the narration of a capture", () => {
		// GIVEN
		const testSubject = buildOpeningSteps;
		const opening = makeOpening({ pgn: CAPTURE_PGN });

		// WHEN
		const steps = testSubject(opening);

		// THEN
		expect(steps).toHaveLength(3);
		expect(steps[2]).toMatchObject({
			index: 2,
			moveNumber: 2,
			side: WHITE,
			san: "exd5",
			from: "e4",
			to: "d5",
			piece: "pawn",
			captured: "pawn",
			text: "White plays exd5: pawn from e4 to d5 capturing the pawn."
		});
	});

	it.each([
		{ name: "an empty line", pgn: EMPTY_PGN },
		{ name: "a whitespace-only line", pgn: "   " }
	])("returns no steps for $name", ({ pgn }) => {
		// GIVEN
		const testSubject = buildOpeningSteps;
		const opening = makeOpening({ pgn });

		// WHEN
		const result = testSubject(opening);

		// THEN
		expect(result).toEqual([]);
	});

	it("throws an error naming the line and the illegal move", () => {
		// GIVEN
		const testSubject = buildOpeningSteps;
		const opening = makeOpening({ pgn: ILLEGAL_PGN });

		// WHEN
		const error = thrownBy(() => testSubject(opening));

		// THEN
		expect(error.message).toBe(
			`Illegal opening line "${ILLEGAL_PGN}": cannot play "${ILLEGAL_SAN}"`
		);
		expect(error.cause).toBeInstanceOf(Error);
	});
});

describe("firstMoveFen", () => {
	it.each(FIRST_MOVE_FEN_CASES)("returns the position after $name", ({ pgn, expected }) => {
		// GIVEN
		const testSubject = firstMoveFen;
		const opening = makeOpening({ pgn });

		// WHEN
		const result = testSubject(opening);

		// THEN
		expect(result).toBe(expected);
	});
});

describe("positionEpd", () => {
	it.each(POSITION_EPD_CASES)("returns the four-field epd for $name", ({ fen, expected }) => {
		// GIVEN
		const testSubject = positionEpd;

		// WHEN
		const result = testSubject(fen);

		// THEN
		expect(result).toBe(expected);
	});
});

describe("isLearnerTurn", () => {
	it.each(LEARNER_TURN_CASES)(
		"returns $expected for $side at step $stepIndex",
		({ side, stepIndex, expected }) => {
			// GIVEN
			const testSubject = isLearnerTurn;

			// WHEN
			const result = testSubject(side, stepIndex);

			// THEN
			expect(result).toBe(expected);
		}
	);
});

describe("expectedMove", () => {
	const steps = buildOpeningSteps(makeOpening({ pgn: ITALIAN_PGN }));

	const EXPECTED_MOVE_CASES: readonly {
		name: string;
		steps: readonly OpeningStep[];
		lineIndex: number;
		expected: string | undefined;
	}[] = [
		{ name: "the first move", steps, lineIndex: 0, expected: "e4" },
		{ name: "the last move", steps, lineIndex: 4, expected: "Bc4" },
		{ name: "a reply after the line ends", steps, lineIndex: 5, expected: undefined },
		{ name: "a negative index", steps, lineIndex: -1, expected: undefined },
		{ name: "an empty line", steps: [], lineIndex: 0, expected: undefined }
	];

	it.each(EXPECTED_MOVE_CASES)("returns the san for $name", ({ steps, lineIndex, expected }) => {
		// GIVEN
		const testSubject = expectedMove;

		// WHEN
		const result = testSubject(steps, lineIndex);

		// THEN
		expect(result).toBe(expected);
	});
});
