import { PIECE_LESSONS } from "./content/piece-lessons";
import { STRATEGY_LESSONS } from "./content/strategy-lessons";
import type { Lesson, LessonStep, PieceKind } from "./types";

const START_FEN = "rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1";
const CASTLING_FEN = "r3k2r/8/8/8/8/8/8/R3K2R w KQkq - 0 1";
const STALEMATE_FEN = "k7/8/1QK5/8/8/8/8/8 b - - 0 1";

export const LESSONS: readonly Lesson[] = [
	...PIECE_LESSONS,
	{
		id: "capturing",
		title: "Capturing and piece values",
		summary: "Take enemy pieces and learn which captures are worth making.",
		steps: [
			{
				fen: START_FEN,
				prompt:
					"Capturing removes an enemy piece from the board. Most pieces capture by moving onto the enemy piece's square; pawns capture diagonally forward.",
				line: [],
				success: "Capturing wins material; the goal is to take more than you lose."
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
				fen: "k7/7n/8/8/8/3B4/8/7K w - - 0 1",
				prompt: "Capture the black knight with your bishop.",
				line: ["Bxh7"],
				hints: [
					"Bishops move diagonally and capture on the square they land on.",
					"The knight on h7 is on the diagonal from d3 to h7."
				],
				wrong: {
					Bg6: "Bg6 is a legal bishop move, but it stops short; land on h7 to capture the knight."
				},
				success: "Bxh7 captures the knight; a bishop captures by landing on its square."
			},
			{
				fen: "7k/8/8/3q4/8/8/8/Kn1R4 w - - 0 1",
				prompt: "Win the black queen with your rook.",
				line: ["Rxd5"],
				hints: [
					"Rooks move in straight lines and capture on the square they land on.",
					"The black queen on d5 is on the same file as your rook on d1."
				],
				wrong: {
					Rxb1: "Rxb1 captures a knight for 3 points, but the queen on d5 is worth 9 points.",
					Kxb1: "Kxb1 also captures only the knight on b1 and leaves the queen on d5."
				},
				success: "Rxd5 wins the queen for free; always look for the most valuable capture."
			},
			{
				fen: "rr2k3/8/8/8/8/8/8/R3K3 w - - 0 1",
				prompt:
					"The black rook on a8 is defended by the rook on b8. Capture the rook on a8 and see what happens.",
				line: ["Rxa8", "Rxa8"],
				hints: [
					"Your rook slides up the open a-file from a1 to a8.",
					"The rook on b8 defends a8 and will recapture your rook."
				],
				wrong: {
					Ra2: "Ra2 is a legal rook move, but it does not capture; slide all the way up the a-file to a8."
				},
				success:
					"After Rxa8, ...Rxa8 recaptures; capturing a defended piece trades rooks instead of winning one."
			},
			{
				fen: START_FEN,
				prompt:
					"Know the piece values: pawn 1, knight 3, bishop 3, rook 5, queen 9. A capture is good when you win more material than you give up.",
				line: [],
				success: "Piece values help you decide which capture is worth making."
			}
		]
	},
	{
		id: "castling",
		title: "Castling",
		summary: "Move your king to safety and activate a rook in one move.",
		steps: [
			{
				fen: CASTLING_FEN,
				prompt:
					"Castling is the only move where two of your pieces move at once: the king slides two squares toward a rook and the rook jumps to the square the king crossed. Neither piece may have moved, the squares between them must be empty, and the king may not castle out of, through, or into check.",
				line: [],
				success: "Castling tucks your king away and activates a rook in one move."
			},
			{
				fen: CASTLING_FEN,
				prompt: "Castle kingside with your h1 rook.",
				line: ["O-O"],
				hints: [
					"Move the king two squares toward the h1 rook.",
					"The king lands on g1 and the rook jumps over it to f1."
				],
				wrong: {
					Kf1: "Kf1 moves the king only one square; castling moves the king two squares and the rook jumps over it.",
					"O-O-O":
						"O-O-O castles queenside with the a1 rook; this task is kingside with the h1 rook."
				},
				success: "O-O castles kingside: the king goes to g1 and the h1 rook goes to f1."
			},
			{
				fen: CASTLING_FEN,
				prompt: "Castle queenside with your a1 rook.",
				line: ["O-O-O"],
				hints: [
					"Move the king two squares toward the a1 rook.",
					"The king lands on c1 and the rook jumps over it to d1."
				],
				wrong: {
					Kd1: "Kd1 moves the king only one square; queenside castling moves it to c1 and places the rook on d1.",
					"O-O": "O-O castles kingside; this task is queenside with the a1 rook."
				},
				success: "O-O-O castles queenside: the king goes to c1 and the a1 rook goes to d1."
			},
			{
				fen: START_FEN,
				prompt:
					"You cannot castle if your king or that rook has already moved, if a piece stands between them, or if your king is in check or would pass through an attacked square.",
				line: [],
				success: "Check those three conditions before you try to castle."
			}
		]
	},
	{
		id: "en-passant-promotion",
		title: "En passant and promotion",
		summary: "Two special pawn rules every player meets.",
		steps: [
			{
				fen: "7k/8/8/3pP3/8/8/8/7K w - d6 0 1",
				prompt:
					"En passant is a special pawn capture: when an enemy pawn moves two squares and lands beside your pawn, you may capture it as if it had moved only one square. The capture must be made immediately, on that very move.",
				line: [],
				success:
					"The en passant capture takes the pawn as it passes; it is only available for one move."
			},
			{
				fen: "7k/8/8/3pP3/8/8/8/7K w - d6 0 1",
				prompt: "Capture the black pawn en passant.",
				line: ["exd6"],
				hints: [
					"En passant captures diagonally, just like a normal pawn capture.",
					"Your pawn on e5 lands on d6 even though the black pawn is on d5."
				],
				wrong: {
					e6: "e6 advances straight ahead and does not capture; capture en passant by moving to d6."
				},
				success:
					"exd6 captures en passant: your pawn lands on d6 and the black pawn on d5 is removed."
			},
			{
				fen: "8/4P3/k7/8/8/8/8/7K w - - 0 1",
				prompt:
					"A pawn that reaches the last rank must be promoted: it becomes a queen, rook, bishop, or knight. A queen is the usual choice; occasionally a knight gives check or forks and is even better.",
				line: [],
				success: "A pawn reaching the eighth rank always promotes."
			},
			{
				fen: "8/4P3/k7/8/8/8/8/7K w - - 0 1",
				prompt: "Promote your pawn to a queen.",
				line: ["e8=Q"],
				hints: [
					"Push the pawn to the last rank (e8).",
					"On promotion the pawn becomes a queen; the move is written e8=Q."
				],
				wrong: {
					"e8=N":
						"Promoting to a knight is legal but does not give you the queen; this task asks for a queen."
				},
				success: "e8=Q promotes the pawn to a queen; it immediately becomes a full queen."
			}
		]
	},
	{
		id: "check-checkmate-stalemate",
		title: "Check, checkmate and stalemate",
		summary: "Know when your king is in danger and when the game is over.",
		steps: [
			{
				fen: "k3r3/8/8/8/8/8/8/4K3 w - - 0 1",
				prompt:
					"Check means your king is being attacked. You must answer it immediately: move the king to safety, block the attack, or capture the checking piece.",
				line: [],
				success: "You may never leave your king in check or make a move that exposes it."
			},
			{
				fen: "k3r3/8/8/8/8/8/8/4KB2 w - - 0 1",
				prompt: "You are in check from the rook on e8. Move your king to a safe square.",
				line: [["Kd1", "Kd2", "Kf2"]],
				hints: [
					"The rook on e8 attacks every square on the e-file.",
					"Move the king off the e-file; d1, d2 and f2 are safe."
				],
				wrong: {
					Be2: "Be2 blocks the check legally, but this exercise asks you to move the king out of check."
				},
				success: "Your king steps off the e-file; moving the king is the simplest way out of check."
			},
			{
				fen: "7k/8/5KQ1/8/8/8/8/8 w - - 0 1",
				prompt:
					"Checkmate is when the king is in check and has no legal way out: no escape square, no block, and no capture of the attacker. The game ends immediately.",
				line: [],
				success: "Checkmate ends the game; the player who delivers it wins."
			},
			{
				fen: "7k/8/5KQ1/8/8/8/8/8 w - - 0 1",
				prompt: "Deliver checkmate with your queen.",
				line: ["Qg7#"],
				hints: [
					"Can your queen move next to the black king where your king protects it?",
					"Move the queen to g7; your king on f6 guards g7."
				],
				wrong: {
					"Qg8+":
						"Qg8+ gives check, but the black king can capture the queen because nothing protects g8."
				},
				success:
					"Qg7# is checkmate: the queen is protected by your king and every escape square is covered."
			},
			{
				fen: STALEMATE_FEN,
				prompt:
					"Stalemate is when the player to move is not in check but has no legal move. The game is a draw.",
				line: [],
				success: "Stalemate is a draw: unlike checkmate, the king is not attacked."
			}
		]
	},
	{
		id: "back-rank-mate",
		title: "The back-rank mate",
		summary: "Punish a king trapped behind its own pawns.",
		steps: [
			{
				fen: "6k1/5ppp/8/8/8/8/8/K7 w - - 0 1",
				prompt:
					"A back-rank mate happens when the enemy king is trapped on its back rank by its own pawns. A rook or queen checks along the rank, and the king has no square to escape to and no piece can block.",
				line: [],
				success: "The pawns that shield a castled king can also trap it on the back rank."
			},
			{
				fen: "6k1/5ppp/8/8/8/8/8/K2R4 w - - 0 1",
				prompt: "Deliver checkmate on the back rank with your rook.",
				line: ["Rd8#"],
				hints: [
					"The black king is boxed in by its own pawns on f7, g7 and h7.",
					"Slide the rook to the eighth rank on d8."
				],
				wrong: {
					Rd7: "Rd7 is legal but does not check the king; the rook must reach the eighth rank to attack g8."
				},
				success:
					"Rd8# is back-rank mate: the rook covers the eighth rank and the pawns block the king."
			},
			{
				fen: "6k1/5ppp/8/8/8/8/2Q5/K7 w - - 0 1",
				prompt: "Deliver checkmate on the back rank with your queen.",
				line: ["Qc8#"],
				hints: [
					"The black king is trapped behind its own pawns.",
					"Move the queen up the c-file to c8."
				],
				wrong: {
					Qc7: "Qc7 is legal but does not attack the king; the queen must reach the eighth rank to check on g8."
				},
				success:
					"Qc8# is back-rank mate: the queen checks along the eighth rank and the pawns block every escape."
			},
			{
				fen: "6k1/5pp1/7p/8/8/8/2Q5/K7 w - - 0 1",
				prompt:
					"To avoid back-rank mate, give your king an escape square (called luft) before trouble arrives, usually by moving a pawn in front of it one square.",
				line: [],
				success:
					"A single pawn move such as h7 to h6 gives the king a flight square and prevents back-rank mate."
			}
		]
	},
	...STRATEGY_LESSONS
];

export function findLesson(id: string): Lesson | undefined {
	return LESSONS.find((lesson) => lesson.id === id);
}

/** A step with a move line is an exercise; an empty line is an explanation slide. */
export function isExerciseStep(step: LessonStep): boolean {
	return step.line.length > 0;
}

export function exerciseCount(lesson: Lesson): number {
	return lesson.steps.filter(isExerciseStep).length;
}

/** 1-based position among exercise steps, or null when the step is a slide. */
export function exerciseNumberAt(lesson: Lesson, stepIndex: number): number | null {
	const step = lesson.steps[stepIndex];
	if (step === undefined || !isExerciseStep(step)) return null;
	let count = 0;
	for (let index = 0; index <= stepIndex; index += 1) {
		const candidate = lesson.steps[index];
		if (candidate !== undefined && isExerciseStep(candidate)) count += 1;
	}
	return count;
}

export function lessonsForPiece(piece: PieceKind): readonly Lesson[] {
	return LESSONS.filter((lesson) => lesson.piece === piece);
}
