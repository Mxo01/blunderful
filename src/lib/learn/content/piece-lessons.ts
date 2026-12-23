import type { Lesson } from "../types";

const START_FEN = "rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1";

export const PIECE_LESSONS: readonly Lesson[] = [
	{
		id: "piece-king",
		title: "The king",
		summary: "Learn how the king moves and captures one square at a time.",
		piece: "king",
		steps: [
			{
				fen: "7k/8/8/2n5/3K4/8/8/8 w - - 0 1",
				movesFrom: "d4",
				prompt:
					"The king moves one square in any direction and captures by stepping onto an adjacent enemy piece. It may never move to a square attacked by the enemy. Castling is a special king move and has its own lesson; it is not shown in these arrows.",
				line: [],
				success:
					"The king moves and captures one square at a time, and it always stays out of check."
			},
			{
				fen: "7k/8/8/8/4K3/8/8/8 w - - 0 1",
				prompt: "Move your king one square up to e5.",
				line: ["Ke5"],
				hints: [
					"The king moves one square in any direction.",
					"From e4, one square up the e-file is e5."
				],
				wrong: {
					Kd4: "Kd4 is a legal king move, but this task asks for e5."
				},
				success: "Ke5 moves the king one square up the e-file."
			},
			{
				fen: "7k/8/8/3p4/4K3/8/8/8 w - - 0 1",
				prompt: "Capture the black pawn with your king.",
				line: ["Kxd5"],
				hints: [
					"The king moves one square in any direction, including diagonally.",
					"The pawn on d5 is one square diagonally up-left from e4."
				],
				wrong: {
					Ke5: "Ke5 is a legal king move, but it does not capture; capture by moving onto the pawn's square, d5."
				},
				success:
					"Kxd5 captures the pawn one square diagonally; the king always moves only one square."
			},
			{
				fen: START_FEN,
				prompt:
					"In a normal move the king moves one square in any direction and may never step into check. Checkmate ends the game, and castling is the king's special two-square move with its own lesson.",
				line: [],
				success: "Protect your king: if it cannot escape check, the game is over."
			}
		]
	},
	{
		id: "piece-queen",
		title: "The queen",
		summary: "Learn how the queen moves and captures along ranks, files, and diagonals.",
		piece: "queen",
		steps: [
			{
				fen: "6k1/3p4/1p3n2/8/3Q4/8/3P4/7K w - - 0 1",
				movesFrom: "d4",
				prompt:
					"The queen moves any number of squares along a rank, a file, or a diagonal and captures by landing on an enemy piece. She combines a rook and a bishop, and pieces block her lines: her own pawn on d2 stops the downward file.",
				line: [],
				success:
					"The queen moves and captures along ranks, files, and diagonals, stopping at the first piece in her way."
			},
			{
				fen: "k7/8/8/8/3Q4/8/8/7K w - - 0 1",
				prompt: "Move your queen along the diagonal to g7.",
				line: ["Qg7"],
				hints: [
					"The queen moves any number of squares along a rank, a file, or a diagonal.",
					"From d4, the diagonal to g7 passes through e5 and f6."
				],
				wrong: {
					"Qd5+":
						"Qd5+ is a legal queen move and gives check, but this task asks for g7 along the diagonal."
				},
				success: "Qg7 moves the queen three squares along the diagonal."
			},
			{
				fen: "6k1/8/8/7p/8/8/8/3Q3K w - - 0 1",
				prompt: "Capture the black pawn with your queen.",
				line: ["Qxh5"],
				hints: [
					"The queen moves like a rook and a bishop combined.",
					"The pawn on h5 is on the same diagonal as d1."
				],
				wrong: {
					"Qd5+":
						"Qd5+ gives check, but the queen does not capture there; the pawn on h5 is on the diagonal from d1 to h5."
				},
				success: "Qxh5 captures the pawn; the queen slid along the diagonal from d1 to h5."
			},
			{
				fen: START_FEN,
				prompt:
					"The queen combines the moves of a rook and a bishop along ranks, files, and diagonals. She is worth 9 points, the most of any piece, so losing her is a heavy price.",
				line: [],
				success: "Use the queen's long range to attack along several lines at once."
			}
		]
	},
	{
		id: "piece-rook",
		title: "The rook",
		summary: "Learn how the rook moves and captures along ranks and files.",
		piece: "rook",
		steps: [
			{
				fen: "k7/3p4/8/8/3R4/8/3P4/7K w - - 0 1",
				movesFrom: "d4",
				prompt:
					"The rook moves any number of squares along a rank or a file and captures by landing on the first enemy piece in its way. Pieces block it: its own pawn on d2 stops the downward line.",
				line: [],
				success:
					"The rook moves and captures along ranks and files, stopping at the first piece in its way."
			},
			{
				fen: "k7/8/8/8/3R4/8/8/7K w - - 0 1",
				prompt: "Move your rook along the rank to f4.",
				line: ["Rf4"],
				hints: [
					"The rook moves any number of squares along a rank or a file.",
					"From d4, slide right along the fourth rank through e4 to f4."
				],
				wrong: {
					Rd5: "Rd5 is a legal rook move, but this task asks for f4 along the rank."
				},
				success: "Rf4 slides the rook two squares along the fourth rank."
			},
			{
				fen: "7k/8/8/p7/8/8/8/R6K w - - 0 1",
				prompt: "Capture the black pawn with your rook.",
				line: ["Rxa5"],
				hints: [
					"Rooks slide any number of squares along a rank or a file.",
					"Your rook starts on a1 and the pawn sits on a5."
				],
				wrong: {
					Ra2: "Ra2 is a legal rook move, but it does not capture; slide all the way to the pawn on a5."
				},
				success: "Rxa5 captures the pawn: the rook slid up the open a-file."
			},
			{
				fen: START_FEN,
				prompt:
					"Rooks are strongest on open files and ranks, where they can slide many squares. Castling also moves a rook and has its own lesson.",
				line: [],
				success: "Rooks are worth 5 points and are strongest on open files and ranks."
			}
		]
	},
	{
		id: "piece-bishop",
		title: "The bishop",
		summary: "Learn how the bishop moves and captures along diagonals.",
		piece: "bishop",
		steps: [
			{
				fen: "6k1/8/1p3n2/8/3B4/8/1P6/7K w - - 0 1",
				movesFrom: "d4",
				prompt:
					"The bishop moves any number of squares diagonally and captures by landing on an enemy piece along a diagonal. Pieces block it: its own pawn on b2 stops that diagonal.",
				line: [],
				success:
					"The bishop moves and captures along diagonals, stopping at the first piece in its way."
			},
			{
				fen: "k7/8/8/8/3B4/8/8/7K w - - 0 1",
				prompt: "Move your bishop diagonally to g7.",
				line: ["Bg7"],
				hints: [
					"The bishop moves any number of squares diagonally.",
					"From d4, the diagonal to g7 passes through e5 and f6."
				],
				wrong: {
					Bf6: "Bf6 is a legal bishop move, but this task asks for g7 along the same diagonal."
				},
				success: "Bg7 moves the bishop three squares along the diagonal."
			},
			{
				fen: "7k/8/7p/8/8/8/8/2B4K w - - 0 1",
				prompt: "Capture the black pawn with your bishop.",
				line: ["Bxh6"],
				hints: [
					"Bishops move diagonally any number of squares.",
					"The pawn on h6 is on the diagonal from c1 to h6."
				],
				wrong: {
					Bd2: "Bd2 is a legal diagonal move, but it does not capture; keep going up the diagonal to h6."
				},
				success: "Bxh6 captures the pawn along the diagonal from c1 to h6."
			},
			{
				fen: START_FEN,
				prompt:
					"Each side starts with one bishop on light squares and one on dark squares. A bishop stays on its colour for the whole game, so it only ever attacks squares of that colour.",
				line: [],
				success: "Each bishop stays on its own colour for the whole game."
			}
		]
	},
	{
		id: "piece-knight",
		title: "The knight",
		summary: "Learn how the knight jumps in an L and captures what it lands on.",
		piece: "knight",
		steps: [
			{
				fen: "k7/8/8/5n2/3N4/8/8/7K w - - 0 1",
				movesFrom: "d4",
				prompt:
					"The knight moves in an L shape: two squares one way and one square the other, and it jumps over any pieces in between. It captures the enemy piece on the square it lands on.",
				line: [],
				success: "The knight moves in an L and is the only piece that can jump over others."
			},
			{
				fen: "k7/8/8/8/3N4/8/8/7K w - - 0 1",
				prompt: "Move your knight to f5.",
				line: ["Nf5"],
				hints: [
					"The knight moves two squares one way and one square the other.",
					"From d4, f5 is two files right and one rank up."
				],
				wrong: {
					Nf3: "Nf3 is a legal knight move, but this task asks for f5."
				},
				success: "Nf5 jumps the knight to f5 in an L shape."
			},
			{
				fen: "7k/8/8/8/8/5p2/8/6NK w - - 0 1",
				prompt: "Capture the black pawn with your knight.",
				line: ["Nxf3"],
				hints: [
					"Knights move in an L: two squares one way and one square the other.",
					"From g1 the pawn on f3 is one square left and two squares up."
				],
				wrong: {
					Nh3: "Nh3 is a legal knight move, but it jumps away from the pawn; f3 is the capture square."
				},
				success: "Nxf3 captures the pawn; knights are the only pieces that can jump."
			},
			{
				fen: START_FEN,
				prompt:
					"Knights are the only pieces that can jump over other pieces, and every knight move changes the colour of the square it lands on.",
				line: [],
				success:
					"Knights are worth 3 points and are strongest near the centre, where they reach the most squares."
			}
		]
	},
	{
		id: "piece-pawn",
		title: "The pawn",
		summary: "Learn how pawns push forward, capture diagonally, and promote.",
		piece: "pawn",
		steps: [
			{
				fen: "k7/8/8/8/8/3n1n2/4P3/7K w - - 0 1",
				movesFrom: "e2",
				prompt:
					"A pawn moves straight forward: one square, or two squares from its starting rank if both squares are clear. It captures one square diagonally forward, never straight ahead. From e2 it can push to e3 or e4 and capture the knights on d3 or f3.",
				line: [],
				success:
					"Pawns push straight forward but capture diagonally forward; they can never move backward."
			},
			{
				fen: "k7/8/8/8/8/8/4P3/7K w - - 0 1",
				prompt: "Move your pawn two squares forward from its starting square.",
				line: ["e4"],
				hints: [
					"A pawn on its starting rank may move two squares if the path is clear.",
					"Move the pawn from e2 to e4, passing over e3."
				],
				wrong: {
					e3: "e3 is a legal pawn move, but it advances only one square; this task asks for the two-square move to e4."
				},
				success: "e4 advances the pawn two squares from its starting rank."
			},
			{
				fen: "7k/8/8/3p4/4P3/8/8/7K w - - 0 1",
				prompt: "Capture the black pawn with your pawn.",
				line: ["exd5"],
				hints: [
					"Pawns move straight ahead but capture one square diagonally forward.",
					"Your pawn on e4 can take the pawn on d5."
				],
				wrong: {
					e5: "e5 moves the pawn straight ahead and does not capture; pawns capture diagonally, so take on d5."
				},
				success: "exd5 captures diagonally; a pawn captures one square forward to either side."
			},
			{
				fen: "8/4P3/k7/8/8/8/8/7K w - - 0 1",
				prompt:
					"A pawn that reaches the last rank must promote to a queen, rook, bishop, or knight, and a pawn may capture en passant. Promotion and en passant have their own lesson.",
				line: [],
				success: "A pawn can never move backward; on the last rank it always promotes."
			}
		]
	}
];
