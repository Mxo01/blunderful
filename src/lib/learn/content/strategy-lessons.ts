import type { Lesson } from "../types";
import { ENDGAME_LESSONS } from "./strategy-endgames";
import { EXTRA_LESSONS } from "./strategy-extras";
import { TACTIC_LESSONS } from "./strategy-tactics";

const START_FEN = "rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1";

const EXISTING_STRATEGY_LESSONS: readonly Lesson[] = [
	{
		id: "strategy-fork",
		title: "The fork",
		summary: "Attack two enemy pieces at once so they cannot both escape.",
		track: "strategies",
		steps: [
			{
				fen: START_FEN,
				prompt:
					"A fork is a move that attacks two or more enemy pieces at the same time with one piece. The opponent can answer only one threat, so the other attacked piece is left to be captured on your next move. Knights are the classic forking piece because their jump can hit two targets from one square, but pawns, queens and rooks fork too.",
				line: [],
				success: "A fork attacks two targets at once; the opponent can save only one of them."
			},
			{
				fen: "r3k3/8/8/1N6/8/8/8/4K3 w - - 0 1",
				prompt: "Fork the black king and rook with your knight.",
				line: ["Nc7+"],
				hints: [
					"A knight on c7 attacks e8 and a8 at the same time.",
					"Jump from b5 to c7, giving check to the king on e8 and hitting the rook on a8."
				],
				wrong: {
					"Nd6+":
						"Nd6+ checks the king on e8, but the knight does not attack the rook on a8; only c7 hits both targets."
				},
				success:
					"Nc7+ forks the king on e8 and the rook on a8; after the king moves, Nxa8 wins the rook."
			},
			{
				fen: "r5k1/8/8/8/4Q3/8/8/7K w - - 0 1",
				prompt: "Fork the black king and rook with your queen.",
				line: ["Qd5+"],
				hints: [
					"Find a square for the queen that attacks both g8 and a8.",
					"The square d5 sits on the diagonal to g8 and the diagonal to a8."
				],
				wrong: {
					"Qe8+":
						"Qe8+ checks along the eighth rank, but the rook on a8 can simply capture the queen; Qd5+ attacks both the king and the rook from safety."
				},
				success:
					"Qd5+ forks the king on g8 and the rook on a8; when the king moves, Qxa8 wins the rook."
			},
			{
				fen: "7k/8/2n1b3/8/3P4/8/8/7K w - - 0 1",
				prompt: "Fork the black knight and bishop with your pawn.",
				line: ["d5"],
				hints: [
					"A pawn attacks the two squares diagonally one step ahead of it.",
					"Push the pawn from d4 to d5 to attack both c6 and e6."
				],
				wrong: {
					Kg2: "Kg2 is a legal king move, but it makes no threat; d5 forks the knight on c6 and the bishop on e6."
				},
				success:
					"d5 forks the knight on c6 and the bishop on e6; one of them is lost, because the pawn attacks both."
			}
		]
	},
	{
		id: "strategy-pin",
		title: "The pin",
		summary: "Freeze an enemy piece against its king or a more valuable piece.",
		track: "strategies",
		steps: [
			{
				fen: START_FEN,
				prompt:
					"A pin is an attack on a piece that cannot move without exposing a more valuable piece behind it. When the piece behind is the king, the pin is absolute and the pinned piece may not move at all, so you can capture it for free. When the piece behind is a queen or rook, the pin is relative: the pinned piece can legally move, but only at the cost of losing the piece behind it.",
				line: [],
				success: "A pinned piece is tied to the more valuable piece behind it."
			},
			{
				fen: "4k3/8/2n5/8/8/8/8/4KB2 w - - 0 1",
				prompt: "Pin the black knight on c6 to the king with your bishop.",
				line: ["Bb5"],
				hints: [
					"Line up your bishop, the knight on c6, and the king on e8 on one diagonal.",
					"Move the bishop from f1 to b5 so the knight is caught between it and the king."
				],
				wrong: {
					Bc4: "Bc4 is a legal bishop move, but it does not attack the knight on c6; b5 lines up the bishop, the knight and the king."
				},
				success:
					"Bb5 pins the knight on c6 to the king on e8; the knight cannot move because it would expose the king."
			},
			{
				fen: "4k3/8/2n5/1B6/8/8/8/4K3 w - - 0 1",
				prompt: "The knight on c6 is pinned to the king. Capture it with your bishop.",
				line: ["Bxc6+"],
				hints: [
					"A pinned piece cannot run away, so take it.",
					"Your bishop on b5 attacks c6; capture there with check."
				],
				wrong: {
					Ba4: "Ba4 moves the bishop away and releases the pin without winning anything; Bxc6+ takes the pinned knight."
				},
				success:
					"Bxc6+ wins the pinned knight with check; an absolutely pinned piece is free material."
			},
			{
				fen: "4k3/8/8/4b3/8/8/8/4R2K w - - 0 1",
				prompt: "The bishop on e5 is pinned to the king on e8. Win it with your rook.",
				line: ["Rxe5+"],
				hints: [
					"Your rook on e1 already attacks up the e-file through the bishop.",
					"Slide the rook up the e-file to e5 and take the bishop with check."
				],
				wrong: {
					Rd1: "Rd1 leaves the e-file and releases the pin; Rxe5+ takes the pinned bishop with check."
				},
				success:
					"Rxe5+ wins the pinned bishop with check; the rook stays on the e-file because the bishop could not escape."
			}
		]
	},
	{
		id: "strategy-skewer",
		title: "The skewer",
		summary: "Check the king in front and win the piece hiding behind it.",
		track: "strategies",
		steps: [
			{
				fen: START_FEN,
				prompt:
					"A skewer is the reverse of a pin: a valuable piece is attacked first and has to move, exposing a less valuable piece behind it on the same line. You skewer most often with check, because the king must move and cannot defend the piece behind it. Rooks and bishops skewer along files, ranks and diagonals; queens do both.",
				line: [],
				success:
					"In a skewer the valuable piece is in front; when it moves, the piece behind falls."
			},
			{
				fen: "4r3/8/8/4k3/8/8/8/R6K w - - 0 1",
				prompt: "Skewer the black king and rook with your rook.",
				line: ["Re1+"],
				hints: [
					"Put your rook on the same file as the king, with the black rook behind the king.",
					"Move from a1 to e1 to check the king on e5; the rook on e7 stands behind it."
				],
				wrong: {
					"Ra5+":
						"Ra5+ checks along the fifth rank, but the king is not shielding anything; Re1+ lines up the king on e5 and the rook on e7 on the same file."
				},
				success:
					"Re1+ skewers the king on e5 and the rook on e7; when the king steps off the e-file, Rxe7 wins the rook."
			},
			{
				fen: "4r3/5k2/8/8/8/8/8/3Q3K w - - 0 1",
				prompt: "Skewer the black king and rook with your queen.",
				line: ["Qh5+"],
				hints: [
					"Find a diagonal through the king on f7 that continues to the rook on e8.",
					"Move the queen to h5: the diagonal runs h5-g6-f7-e8."
				],
				wrong: {
					"Qd7+":
						"Qd7+ checks along the seventh rank, but it does not line up the rook; Qh5+ checks on the diagonal that runs through f7 to e8."
				},
				success:
					"Qh5+ skewers the king on f7 and the rook on e8; after the king moves off the diagonal, Qxe8 wins the rook."
			},
			{
				fen: START_FEN,
				prompt:
					"Pin and skewer look alike: both line up your piece, an enemy piece, and another enemy piece behind it. In a pin the less valuable piece is in front and cannot move; in a skewer the more valuable piece is in front and must move, leaving the piece behind it undefended.",
				line: [],
				success: "Pin: the valuable piece is behind. Skewer: the valuable piece is in front."
			}
		]
	},
	{
		id: "strategy-discovered-attack",
		title: "The discovered attack",
		summary: "Move one piece out of the way and let the piece behind it strike.",
		track: "strategies",
		steps: [
			{
				fen: START_FEN,
				prompt:
					"A discovered attack happens when one of your pieces moves out of the way and uncovers an attack from another piece behind it. If the moving piece also gives check, the opponent faces two threats at once and can answer only one. Moving the blocker with check is the strongest form: the revealed piece wins material while the king must respond.",
				line: [],
				success: "Move the blocking piece away and the piece behind it attacks through the gap."
			},
			{
				fen: "4k3/8/8/8/4N3/8/8/4R2K w - - 0 1",
				prompt: "Move your knight off the e-file to uncover check from your rook.",
				line: ["Nd6+"],
				hints: [
					"Your rook on e1 aims at the king on e8, but your own knight on e4 blocks the file.",
					"Jump the knight to d6: it clears the e-file and gives check itself."
				],
				wrong: {
					Kg1: "Kg1 leaves the knight on e4 blocking your rook; move the knight away with check to uncover the rook."
				},
				success:
					"Nd6+ uncovers the rook's check on the e-file while the knight also checks the king; double check is a discovered attack at its strongest."
			},
			{
				fen: "5k1r/8/8/8/3N4/8/1B6/K7 w - - 0 1",
				prompt:
					"Your knight blocks your bishop's diagonal to the rook on h8. Move the knight with check to uncover the attack on the rook.",
				line: ["Ne6+"],
				hints: [
					"Moving the knight off d4 opens the diagonal b2-c3-d4-e5-f6-g7-h8.",
					"Jump to e6: the knight checks the king on f8 while the bishop attacks the rook on h8."
				],
				wrong: {
					Nf5: "Nf5 uncovers the bishop's attack on the rook, but it is not check, so Black simply moves the rook away; Ne6+ forces the king to answer while the bishop hits the rook."
				},
				success:
					"Ne6+ is a discovered attack with check: the knight attacks the king on f8 while the bishop attacks the rook on h8, so after the king moves, Bxh8 wins the rook."
			},
			{
				fen: START_FEN,
				prompt:
					"Look through your own pieces before every move: a piece you were about to move may be hiding an attack from a rook, bishop or queen behind it. Moving it out of the way with check turns that hidden line into a discovered attack the opponent cannot meet.",
				line: [],
				success: "A blocker can be moved away with check to unleash the piece behind it."
			}
		]
	}
];

export const STRATEGY_LESSONS: readonly Lesson[] = [
	...EXISTING_STRATEGY_LESSONS,
	...ENDGAME_LESSONS,
	...TACTIC_LESSONS,
	...EXTRA_LESSONS
];
