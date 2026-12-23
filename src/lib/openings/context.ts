import { Chess, type Move, type PieceSymbol } from "chess.js";
import { parsePgnMoves } from "./dataset";
import type { Opening, OpeningSide } from "./types";

export interface OpeningStep {
	index: number;
	moveNumber: number;
	side: OpeningSide;
	san: string;
	from: string;
	to: string;
	piece: string;
	captured: string | null;
	fenBefore: string;
	fenAfter: string;
	epdAfter: string;
	text: string;
}

const PIECE_NAMES: Readonly<Record<PieceSymbol, string>> = {
	p: "pawn",
	n: "knight",
	b: "bishop",
	r: "rook",
	q: "queen",
	k: "king"
};

const SIDE_NAMES: Readonly<Record<OpeningSide, string>> = {
	white: "White",
	black: "Black"
};

const MOVES_PER_FULL_MOVE = 2;
const EPD_FIELDS = 4;
const STANDARD_START_FEN = "rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1";
const BLACK_START_FEN = "rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR b KQkq - 0 1";

function stepText(
	side: OpeningSide,
	san: string,
	piece: string,
	from: string,
	to: string,
	captured: string | null
): string {
	const captureText = captured ? ` capturing the ${captured}` : "";
	return `${SIDE_NAMES[side]} plays ${san}: ${piece} from ${from} to ${to}${captureText}.`;
}

export function buildOpeningSteps(opening: Opening): OpeningStep[] {
	const chess = new Chess();
	const steps: OpeningStep[] = [];
	for (const [index, san] of parsePgnMoves(opening.pgn).entries()) {
		const fenBefore = chess.fen();
		let move: Move;
		try {
			move = chess.move(san, { strict: true });
		} catch (error) {
			throw new Error(`Illegal opening line "${opening.pgn}": cannot play "${san}"`, {
				cause: error
			});
		}
		const side: OpeningSide = index % MOVES_PER_FULL_MOVE === 0 ? "white" : "black";
		const piece = PIECE_NAMES[move.piece];
		const captured = move.captured === undefined ? null : PIECE_NAMES[move.captured];
		steps.push({
			index,
			moveNumber: Math.floor(index / MOVES_PER_FULL_MOVE) + 1,
			side,
			san: move.san,
			from: move.from,
			to: move.to,
			piece,
			captured,
			fenBefore,
			fenAfter: move.after,
			epdAfter: positionEpd(move.after),
			text: stepText(side, move.san, piece, move.from, move.to, captured)
		});
	}
	return steps;
}

/**
 * Full FEN after the opening's first move, used for card previews. Lines that
 * open with Black (1...) replay from the Black-to-move start; malformed lines
 * fall back to the standard start position.
 */
export function firstMoveFen(opening: Opening): string {
	const firstSan = parsePgnMoves(opening.pgn)[0];
	if (firstSan === undefined) return STANDARD_START_FEN;
	for (const startFen of [STANDARD_START_FEN, BLACK_START_FEN]) {
		const chess = new Chess(startFen);
		try {
			chess.move(firstSan, { strict: true });
			return chess.fen();
		} catch {
			// Try the next side to move.
		}
	}
	return STANDARD_START_FEN;
}

/**
 * Four-field EPD. The en passant square is kept only when a legal en passant
 * capture exists, so positions that merely look alike do not split.
 */
export function positionEpd(fen: string): string {
	try {
		return new Chess(fen).fen().split(" ").slice(0, EPD_FIELDS).join(" ");
	} catch {
		return fen.trim().split(/\s+/).slice(0, EPD_FIELDS).join(" ");
	}
}

export function isLearnerTurn(side: OpeningSide, stepIndex: number): boolean {
	const mover: OpeningSide = stepIndex % MOVES_PER_FULL_MOVE === 0 ? "white" : "black";
	return mover === side;
}

export function expectedMove(steps: readonly OpeningStep[], lineIndex: number): string | undefined {
	return steps[lineIndex]?.san;
}
