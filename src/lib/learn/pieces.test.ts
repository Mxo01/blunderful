import { describe, expect, it } from "vite-plus/test";
import { PIECE_GUIDE, PIECE_VALUES, type PieceGuide } from "./pieces";
import { PIECES, type PieceKind } from "./types";

interface PieceExpectation {
	kind: PieceKind;
	letter: PieceGuide["letter"];
	name: string;
	value: number | null;
	valueLabel: string;
}

const PIECE_EXPECTATIONS: readonly PieceExpectation[] = [
	{ kind: "pawn", letter: "P", name: "Pawn", value: 1, valueLabel: "1 point" },
	{ kind: "knight", letter: "N", name: "Knight", value: 3, valueLabel: "3 points" },
	{ kind: "bishop", letter: "B", name: "Bishop", value: 3, valueLabel: "3 points" },
	{ kind: "rook", letter: "R", name: "Rook", value: 5, valueLabel: "5 points" },
	{ kind: "queen", letter: "Q", name: "Queen", value: 9, valueLabel: "9 points" },
	{ kind: "king", letter: "K", name: "King", value: null, valueLabel: "Priceless" }
];

describe("PIECE_VALUES", () => {
	it.each(PIECE_EXPECTATIONS)("values $kind at $value", ({ kind, value }) => {
		// GIVEN
		const testSubject = PIECE_VALUES;

		// WHEN
		const result = testSubject[kind];

		// THEN
		expect(result).toBe(value);
	});
});

describe("PIECE_GUIDE", () => {
	it("covers every piece kind exactly once", () => {
		// GIVEN
		const testSubject = PIECE_GUIDE;

		// WHEN
		const kinds = testSubject.map((entry) => entry.kind).sort();

		// THEN
		expect(testSubject).toHaveLength(PIECES.length);
		expect(kinds).toEqual([...PIECES].sort());
	});

	it.each(PIECE_EXPECTATIONS)("describes $kind with its letter, value and prose", (expected) => {
		// GIVEN
		const testSubject = PIECE_GUIDE;

		// WHEN
		const guide = testSubject.find((entry) => entry.kind === expected.kind);

		// THEN
		expect(guide).toMatchObject({
			kind: expected.kind,
			letter: expected.letter,
			name: expected.name,
			value: expected.value,
			valueLabel: expected.valueLabel
		});
		expect(guide?.value).toBe(PIECE_VALUES[expected.kind]);
		expect(guide?.summary.trim().length).toBeGreaterThan(0);
		expect(guide?.moves.trim().length).toBeGreaterThan(0);
		expect(guide?.captures.trim().length).toBeGreaterThan(0);
	});
});
