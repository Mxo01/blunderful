import type { PieceKind } from "./types";

export const PAWN_VALUE = 1;
export const KNIGHT_VALUE = 3;
export const BISHOP_VALUE = 3;
export const ROOK_VALUE = 5;
export const QUEEN_VALUE = 9;

export const PIECE_VALUES: Readonly<Record<PieceKind, number | null>> = {
	pawn: PAWN_VALUE,
	knight: KNIGHT_VALUE,
	bishop: BISHOP_VALUE,
	rook: ROOK_VALUE,
	queen: QUEEN_VALUE,
	king: null
};

export interface PieceGuide {
	kind: PieceKind;
	letter: "P" | "N" | "B" | "R" | "Q" | "K";
	name: string;
	value: number | null;
	valueLabel: string;
	summary: string;
	moves: string;
	captures: string;
}

export const PIECE_GUIDE: readonly PieceGuide[] = [
	{
		kind: "pawn",
		letter: "P",
		name: "Pawn",
		value: PAWN_VALUE,
		valueLabel: "1 point",
		summary:
			"The pawn is the smallest piece, and every other piece is valued by how many pawns it is worth.",
		moves:
			"A pawn moves one square straight forward, or two squares from its starting rank if both squares are empty. It can never move backward.",
		captures:
			"A pawn captures one square diagonally forward. It can also capture en passant and must promote when it reaches the last rank."
	},
	{
		kind: "knight",
		letter: "N",
		name: "Knight",
		value: KNIGHT_VALUE,
		valueLabel: "3 points",
		summary: "The knight is a minor piece and the only piece that can jump over others.",
		moves:
			"A knight moves in an L shape: two squares in one direction and one square perpendicular. Every knight move changes the colour of the square it stands on.",
		captures:
			"A knight captures by landing on an enemy piece on any square its L-shaped move reaches, jumping over anything in between."
	},
	{
		kind: "bishop",
		letter: "B",
		name: "Bishop",
		value: BISHOP_VALUE,
		valueLabel: "3 points",
		summary: "The bishop is a minor piece that always stays on the square colour it starts on.",
		moves: "A bishop moves diagonally any number of squares, as long as its path is not blocked.",
		captures:
			"A bishop captures by moving diagonally onto an enemy piece, so it can only ever take pieces standing on its own colour."
	},
	{
		kind: "rook",
		letter: "R",
		name: "Rook",
		value: ROOK_VALUE,
		valueLabel: "5 points",
		summary: "The rook is a major piece and the strongest piece after the queen.",
		moves:
			"A rook moves any number of squares along a rank or file, as long as its path is clear. Castling is the only move that also moves the rook.",
		captures:
			"A rook captures by sliding onto an enemy piece along a rank or file; it stops on the first piece in its way."
	},
	{
		kind: "queen",
		letter: "Q",
		name: "Queen",
		value: QUEEN_VALUE,
		valueLabel: "9 points",
		summary:
			"The queen is the most powerful piece, combining the movement of a rook and a bishop in one.",
		moves:
			"The queen moves any number of squares in a straight line along a rank, a file, or a diagonal, as long as its path is clear.",
		captures:
			"The queen captures by moving onto an enemy piece along any of its lines, exactly as it moves."
	},
	{
		kind: "king",
		letter: "K",
		name: "King",
		value: null,
		valueLabel: "Priceless",
		summary:
			"The king is the piece the whole game protects: checkmate ends the game, so it has no point value.",
		moves:
			"The king moves one square in any direction. Castling is a special king move that also moves a rook two squares toward the king.",
		captures:
			"The king captures by moving one square onto an adjacent enemy piece, as long as that square is not attacked."
	}
];
