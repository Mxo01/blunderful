import { Chess } from "chess.js";
import { describe, expect, it, vi } from "vite-plus/test";
import { arrowForMove, arrowsFromPosition, type MoveArrow } from "./arrows";

const START_FEN = "rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1";
const CASTLING_FEN = "r3k2r/8/8/8/8/8/8/R3K2R w KQkq - 0 1";
const PROMOTION_FEN = "7k/4P3/8/8/8/8/8/7K w - - 0 1";
const CAPTURE_FEN = "7k/8/8/3p4/4P3/8/8/7K w - - 0 1";
const ROOK_FEN = "7k/8/8/8/8/8/4p3/4R2K w - - 0 1";
const INVALID_FEN = "not-a-fen";
const ENGINE_FAILURE = "engine failure";

const INVALID_SQUARES = ["e9", "z9", "i1", "e0", ""];

const sortArrows = (arrows: readonly MoveArrow[]): MoveArrow[] =>
	[...arrows].sort((first, second) => first.to.localeCompare(second.to));

const failMoves = () =>
	vi.spyOn(Chess.prototype, "moves").mockImplementation(() => {
		throw new Error(ENGINE_FAILURE);
	});

describe("arrowsFromPosition", () => {
	it.each(INVALID_SQUARES)("returns no arrows for the invalid square %j", (square) => {
		// GIVEN
		const testSubject = arrowsFromPosition;

		// WHEN
		const result = testSubject(START_FEN, square);

		// THEN
		expect(result).toEqual([]);
	});

	it("returns no arrows for an invalid fen", () => {
		// GIVEN
		const testSubject = arrowsFromPosition;

		// WHEN
		const result = testSubject(INVALID_FEN, "e1");

		// THEN
		expect(result).toEqual([]);
	});

	it("returns no arrows for an empty square", () => {
		// GIVEN
		const testSubject = arrowsFromPosition;

		// WHEN
		const result = testSubject(START_FEN, "e4");

		// THEN
		expect(result).toEqual([]);
	});

	it("excludes castling moves from the king arrows", () => {
		// GIVEN
		const testSubject = arrowsFromPosition;

		// WHEN
		const result = sortArrows(testSubject(CASTLING_FEN, "e1"));

		// THEN
		expect(result).toEqual([
			{ from: "e1", to: "d1", capture: false },
			{ from: "e1", to: "d2", capture: false },
			{ from: "e1", to: "e2", capture: false },
			{ from: "e1", to: "f1", capture: false },
			{ from: "e1", to: "f2", capture: false }
		]);
	});

	it("dedupes promotion moves that share the same target square", () => {
		// GIVEN
		const testSubject = arrowsFromPosition;

		// WHEN
		const result = testSubject(PROMOTION_FEN, "e7");

		// THEN
		expect(result).toEqual([{ from: "e7", to: "e8", capture: false }]);
	});

	it("marks captures and leaves quiet moves unmarked", () => {
		// GIVEN
		const testSubject = arrowsFromPosition;

		// WHEN
		const result = sortArrows(testSubject(ROOK_FEN, "e1"));

		// THEN
		expect(result).toEqual([
			{ from: "e1", to: "a1", capture: false },
			{ from: "e1", to: "b1", capture: false },
			{ from: "e1", to: "c1", capture: false },
			{ from: "e1", to: "d1", capture: false },
			{ from: "e1", to: "e2", capture: true },
			{ from: "e1", to: "f1", capture: false },
			{ from: "e1", to: "g1", capture: false }
		]);
	});

	it("returns no arrows when the engine throws", () => {
		// GIVEN
		const moves = failMoves();
		const testSubject = arrowsFromPosition;

		// WHEN
		const result = testSubject(START_FEN, "e2");

		// THEN
		expect(result).toEqual([]);
		moves.mockRestore();
	});
});

describe("arrowForMove", () => {
	it("returns the arrow for a legal quiet move", () => {
		// GIVEN
		const testSubject = arrowForMove;

		// WHEN
		const result = testSubject(START_FEN, "e4");

		// THEN
		expect(result).toEqual({ from: "e2", to: "e4", capture: false });
	});

	it("marks the arrow for a legal capture", () => {
		// GIVEN
		const testSubject = arrowForMove;

		// WHEN
		const result = testSubject(CAPTURE_FEN, "exd5");

		// THEN
		expect(result).toEqual({ from: "e4", to: "d5", capture: true });
	});

	it("uses the first legal alternative", () => {
		// GIVEN
		const testSubject = arrowForMove;

		// WHEN
		const result = testSubject(START_FEN, ["Nf3", "e4"]);

		// THEN
		expect(result).toEqual({ from: "g1", to: "f3", capture: false });
	});

	it("skips illegal alternatives until one is legal", () => {
		// GIVEN
		const testSubject = arrowForMove;

		// WHEN
		const result = testSubject(START_FEN, ["Qh5", "e4"]);

		// THEN
		expect(result).toEqual({ from: "e2", to: "e4", capture: false });
	});

	it("returns null for an empty alternative list", () => {
		// GIVEN
		const testSubject = arrowForMove;

		// WHEN
		const result = testSubject(START_FEN, []);

		// THEN
		expect(result).toBeNull();
	});

	it("returns null when no alternative is legal", () => {
		// GIVEN
		const testSubject = arrowForMove;

		// WHEN
		const result = testSubject(START_FEN, ["Qh5", "Qa1"]);

		// THEN
		expect(result).toBeNull();
	});

	it("returns null for an illegal move", () => {
		// GIVEN
		const testSubject = arrowForMove;

		// WHEN
		const result = testSubject(START_FEN, "Qh5");

		// THEN
		expect(result).toBeNull();
	});

	it("returns null for an invalid fen", () => {
		// GIVEN
		const testSubject = arrowForMove;

		// WHEN
		const result = testSubject(INVALID_FEN, "e4");

		// THEN
		expect(result).toBeNull();
	});

	it("returns null when the engine throws", () => {
		// GIVEN
		const moves = failMoves();
		const testSubject = arrowForMove;

		// WHEN
		const result = testSubject(START_FEN, "e4");

		// THEN
		expect(result).toBeNull();
		moves.mockRestore();
	});
});
