import { Chess, type Move, type Square } from "chess.js";
import type { LessonMove } from "./types";

export interface MoveArrow {
	from: string;
	to: string;
	capture: boolean;
}

// Burnt orange/brown stays readable on both themes and both square colours.
export const HINT_ARROW_COLOR = "#c2410c";

const SQUARE_PATTERN = /^[a-h][1-8]$/;
// k/q are castling flags; castling moves two pieces and has its own lesson.
const CASTLE_FLAG = /[kq]/;

function isSquare(value: string): value is Square {
	return SQUARE_PATTERN.test(value);
}

function parsePosition(fen: string): Chess | null {
	try {
		return new Chess(fen);
	} catch {
		return null;
	}
}

function toArrow(move: Move): MoveArrow {
	return { from: move.from, to: move.to, capture: move.captured !== undefined };
}

export function arrowsFromPosition(fen: string, square: string): MoveArrow[] {
	if (!isSquare(square)) return [];
	const chess = parsePosition(fen);
	if (!chess) return [];
	try {
		const arrows: MoveArrow[] = [];
		const seenTargets = new Set<string>();
		for (const move of chess.moves({ square, verbose: true })) {
			if (CASTLE_FLAG.test(move.flags)) continue;
			if (seenTargets.has(move.to)) continue;
			seenTargets.add(move.to);
			arrows.push(toArrow(move));
		}
		return arrows;
	} catch {
		return [];
	}
}

function acceptedSans(move: LessonMove): readonly string[] {
	return typeof move === "string" ? [move] : move;
}

export function arrowForMove(fen: string, move: LessonMove): MoveArrow | null {
	const chess = parsePosition(fen);
	if (!chess) return null;
	try {
		const legal = chess.moves({ verbose: true });
		for (const san of acceptedSans(move)) {
			const found = legal.find((candidate) => candidate.san === san);
			if (found) return toArrow(found);
		}
		return null;
	} catch {
		return null;
	}
}
