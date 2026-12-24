import type { Lesson } from "../types";

const START_FEN = "rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1";

export const ENDGAME_LESSONS: readonly Lesson[] = [
	{
		id: "strategy-opposition",
		title: "The opposition",
		summary: "Face the enemy king with one square between you and force it to move first.",
		track: "strategies",
		steps: [
			{
				fen: START_FEN,
				prompt:
					"The opposition is a king stand-off: when the two kings face each other on the same file or rank with exactly one square between them, the player who must move has to give way. Taking the opposition puts your opponent on the spot: their king steps aside, and your king follows, gaining ground for your own pieces. It is the key technique for promoting a pawn with your king.",
				line: [],
				success:
					"Kings facing each other with one square between them: the side to move must give ground."
			},
			{
				fen: "8/8/8/4k3/8/3K4/8/8 w - - 0 1",
				prompt: "Take the opposition with your king.",
				line: ["Ke3"],
				hints: [
					"The opposition means the kings face each other with one square between them, and the side to move must give way.",
					"Step into the black king's file: move to e3 so the kings face each other on the e-file."
				],
				wrong: {
					Kc3: "Kc3 moves away from the black king and does not take the opposition; Ke3 lines the kings up with one square between them and leaves Black to move."
				},
				success:
					"Ke3 takes the opposition: the kings face each other on the e-file and Black must move first."
			},
			{
				fen: "8/8/8/5k2/3K4/8/8/8 w - - 0 1",
				prompt: "Take the opposition along the rank with your king.",
				line: ["Kd5"],
				hints: [
					"The opposition also works along a rank: kings on the same rank with one square between them.",
					"Move to d5 so the kings face each other on the fifth rank."
				],
				wrong: {
					Kc5: "Kc5 leaves three files between the kings; Kd5 leaves exactly one square between them and gives the move to Black.",
					Kc4: "Kc4 retreats and lets the black king advance; Kd5 takes the opposition on the fifth rank."
				},
				success:
					"Kd5 takes the opposition along the rank; the black king must give way and your king follows."
			},
			{
				fen: "8/3k4/8/3PK3/8/8/8/8 w - - 0 1",
				prompt: "Advance your passed pawn: your king has the opposition.",
				line: ["d6"],
				hints: [
					"Your king on e5 has the opposition, and the pawn on d5 is two squares from promotion.",
					"Push the pawn: d6 gains a rank, and your king keeps the black king out while the pawn advances."
				],
				wrong: {
					Ke4: "Ke4 retreats and hands the opposition to Black; d6 gains a rank with the pawn while your king keeps the black king out."
				},
				success:
					"d6 uses the opposition: the black king must give way, and your king escorts the pawn to promotion."
			}
		]
	},
	{
		id: "strategy-queen-mate",
		title: "King and queen mate",
		summary: "Use the queen to cut the king off, bring your king close, and deliver mate.",
		track: "strategies",
		steps: [
			{
				fen: START_FEN,
				prompt:
					"With a king and a queen against a lone king, the queen cuts off squares to shrink the enemy king's box and drives it to the edge of the board. The queen cannot mate alone, because the enemy king would capture it: bring your own king close to protect the queen, then mate on the edge. Keep your queen at a safe distance until your king is in place.",
				line: [],
				success:
					"The queen shrinks the box and drives the king to the edge; your king protects the queen for mate."
			},
			{
				fen: "4k3/8/4K3/8/8/8/8/1Q6 w - - 0 1",
				prompt: "Deliver checkmate with your queen.",
				line: ["Qb8#"],
				hints: [
					"Your king on e6 already covers d7, e7 and f7, so the black king has no escape on the seventh rank.",
					"Check along the eighth rank: move the queen to b8 so it attacks e8 and covers d8 and f8."
				],
				wrong: {
					"Qb5+":
						"Qb5+ checks on the diagonal, but the black king escapes to d8; Qb8# checks along the eighth rank while your king covers d7, e7 and f7."
				},
				success:
					"Qb8# is mate: the queen covers the whole eighth rank and your king covers the seventh."
			},
			{
				fen: "6k1/3Q4/8/4K3/8/8/8/8 w - - 0 1",
				prompt: "Bring your king closer to support the mate.",
				line: ["Kf6"],
				hints: [
					"The queen on d7 has boxed the black king in, but a queen mate needs your king close to protect the queen.",
					"Step to f6: your king then guards g7, the square next to the black king."
				],
				wrong: {
					"Qg7+":
						"Qg7+ loses the queen: the black king captures it because your king on e5 does not protect g7. Kf6 first guards g7 so the mate is ready.",
					Ke6: "Ke6 is close, but your king does not guard g7 from e6; Kf6 protects the mating square directly."
				},
				success:
					"Kf6 brings your king to guard g7; with the king beside the mate, the queen can finish on the next move."
			},
			{
				fen: "7k/3Q4/5K2/8/8/8/8/8 w - - 0 1",
				prompt: "Deliver checkmate with your queen.",
				line: ["Qg7#"],
				hints: [
					"The king on f6 protects g7, so the queen can safely move next to the black king.",
					"Move the queen from d7 to g7: the king cannot capture it and has no escape square."
				],
				wrong: {
					"Qd8+":
						"Qd8+ checks along the eighth rank, but the black king slips to h7; Qg7# puts the queen beside the king, protected by your king on f6."
				},
				success: "Qg7# is mate: the queen is protected by your king and covers g8 and h7."
			}
		]
	},
	{
		id: "strategy-rook-mate",
		title: "King and rook mate",
		summary: "Cut the enemy king off with your rook, walk your king up, and mate on the edge.",
		track: "strategies",
		steps: [
			{
				fen: START_FEN,
				prompt:
					"A king and rook mate the same way as a king and queen: the rook cuts the enemy king off along a rank or file, shrinking the box, and your king marches up to support the rook. Like a queen, the rook cannot mate alone because the enemy king would capture it; the checkmate comes at the edge with your king protecting the rook. The difference is that the rook only cuts in straight lines, so the two pieces share the work.",
				line: [],
				success:
					"The rook cuts the king off along a rank or file; your king marches up to protect the mating move."
			},
			{
				fen: "8/8/8/4k3/8/4K3/8/R7 w - - 0 1",
				prompt: "Cut the black king off from the fourth rank with your rook.",
				line: ["Ra4"],
				hints: [
					"A lone rook cannot mate, but it can cut the king off along a rank so it cannot cross.",
					"Slide the rook from a1 to a4: the fourth rank becomes a barrier and the black king is confined to the top of the board."
				],
				wrong: {
					"Ra5+":
						"Ra5+ gives check, but it puts the rook on the fifth rank and does not bar the king from the fourth rank; Ra4 draws the line on the fourth rank instead.",
					Ra3: "Ra3 puts the rook on the same rank as your king, not on the fourth rank; Ra4 is the cut-off square."
				},
				success:
					"Ra4 cuts the black king off from the fourth rank and below; now your king can march up while the rook keeps the king boxed in."
			},
			{
				fen: "6k1/8/6K1/8/8/8/8/R7 w - - 0 1",
				prompt: "Deliver checkmate with your rook.",
				line: ["Ra8#"],
				hints: [
					"Your king on g6 covers g7, h7 and f7, so the black king has no escape on the seventh rank.",
					"Slide the rook up to a8 to check along the eighth rank; the king guards the escape squares on the seventh."
				],
				wrong: {
					Ra7: "Ra7 is legal and puts the rook on the seventh rank, but it does not check the king; the rook must reach a8 to attack g8 along the eighth rank.",
					Ra6: "Ra6 does not check the black king; Ra8# checks along the eighth rank while your king covers the escape squares."
				},
				success:
					"Ra8# is mate: the rook covers the eighth rank and your king on g6 covers g7, h7 and f7."
			},
			{
				fen: "7k/5K2/8/8/8/8/8/R7 w - - 0 1",
				prompt: "Deliver checkmate with your rook.",
				line: ["Rh1#"],
				hints: [
					"Your king on f7 covers g8 and g7; the only remaining escape is h7.",
					"Check along the h-file from h1: the rook attacks h7 and h8 at once."
				],
				wrong: {
					"Ra8+":
						"Ra8+ checks along the eighth rank, but the black king escapes to h7; Rh1# checks up the h-file, where the rook also covers h7."
				},
				success: "Rh1# is mate: the rook covers the h-file and your king on f7 covers g8 and g7."
			}
		]
	},
	{
		id: "strategy-ladder-mate",
		title: "The ladder mate",
		summary: "Two rooks on neighbouring ranks drive the king to the edge and mate.",
		track: "strategies",
		steps: [
			{
				fen: START_FEN,
				prompt:
					"Two rooks mate without the help of their king. Place the rooks on neighbouring ranks, like the rungs of a ladder: one rook checks the king along one rank while the other cuts off the rank behind it. The king can never cross a rook's rank, so each check pushes it one rank closer to the edge, where the ladder closes in for checkmate. Keep the rooks at a distance so the king cannot capture one.",
				line: [],
				success:
					"Rooks on neighbouring ranks form a ladder: one cuts a rank, the other checks, and the king is pushed to the edge."
			},
			{
				fen: "8/8/8/4k3/R7/8/8/K6R w - - 0 1",
				prompt: "Drive the black king up one rank with check while keeping the ladder intact.",
				line: ["Rh5+"],
				hints: [
					"A ladder is two rooks on neighbouring ranks; one rook cuts the rank behind the king while the other checks.",
					"Leave the rook on a4 on the fourth rank and check along the fifth rank with the h1 rook: Rh5+."
				],
				wrong: {
					"Ra5+":
						"Ra5+ checks along the fifth rank, but it abandons the fourth rank and the black king escapes downward to d4. Rh5+ adds a second rank to the ladder while Ra4 stays put."
				},
				success:
					"Rh5+ checks along the fifth rank while Ra4 still cuts the fourth; the black king is pushed up to the sixth rank or beyond."
			},
			{
				fen: "8/8/4k3/7R/R7/8/8/7K w - - 0 1",
				prompt: "Keep the rooks on neighbouring ranks and drive the king up with check.",
				line: ["Ra6+"],
				hints: [
					"The rooks on the fourth and fifth ranks already cage the black king from below.",
					"Jump the a4 rook past the other rook to a6, checking along the sixth rank while Rh5 keeps the fifth rank closed."
				],
				wrong: {
					"Rh6+":
						"Rh6+ checks from the fifth rank but opens the fifth rank, so the black king escapes downward to d5. Jump the lower rook to a6 to check while Rh5 still guards the fifth rank.",
					"Re4+":
						"Re4+ checks up the e-file, but the king steps sideways to d6; Ra6+ cuts the whole sixth rank."
				},
				success:
					"Ra6+ is the ladder: the rook jumps over to the sixth rank while Rh5 still cuts the fifth, so the black king must retreat to the seventh rank or beyond."
			},
			{
				fen: "3k4/1R6/8/7R/8/8/8/K7 w - - 0 1",
				prompt: "Deliver checkmate with the ladder.",
				line: ["Rh8#"],
				hints: [
					"One rook guards the seventh rank; the other is ready to check along the eighth.",
					"Slide the h5 rook to h8: the rook on b7 still cuts the seventh rank, so the black king has no escape."
				],
				wrong: {
					"Rb8+":
						"Rb8+ abandons the seventh rank, so the black king escapes to c7; Rh8# keeps Rb7 guarding the seventh rank while the rook on h8 covers the eighth."
				},
				success:
					"Rh8# is ladder mate: Rh8 covers the eighth rank and Rb7 covers the seventh, leaving the black king no square."
			}
		]
	},
	{
		id: "strategy-promotion-race",
		title: "The promotion race",
		summary:
			"Count the moves in a pawn race: promote first, promote with check, or step into the square.",
		track: "strategies",
		steps: [
			{
				fen: START_FEN,
				prompt:
					"A promotion race is a pawn dash to the eighth rank. Count the moves each pawn needs: the side who promotes first usually wins, and promoting with check gains a free tempo because the opponent must answer the check instead of promoting too. If you are defending, the pawn's 'square' tells you whether your king can catch it: draw a square with the pawn on one corner and its promotion square on the opposite corner, and a king inside it always catches the pawn.",
				line: [],
				success:
					"Count the tempos: promote first, promote with check when you can, and use the square to catch a pawn."
			},
			{
				fen: "7k/8/1P6/8/8/6p1/8/K7 w - - 0 1",
				prompt: "Win the pawn race with your pawn.",
				line: ["b7"],
				hints: [
					"Count the moves: your pawn needs two pushes to promote (b7, then b8), and Black's pawn also needs two (g2, then g1).",
					"You move first, so push b7 now: after ...g2 you play b8=Q with check and stop Black's pawn."
				],
				wrong: {
					Ka2: "Ka2 wastes a tempo: Black's pawn reaches g2 before yours, so you promote only after Black does. Push b7 first so your promotion comes with check."
				},
				success:
					"b7 starts the sprint: your pawn promotes with check first, and the new queen stops Black's pawn."
			},
			{
				fen: "4k3/2P5/4K3/8/8/8/1p6/8 w - - 0 1",
				prompt: "Promote to a queen and finish the game.",
				line: ["c8=Q#"],
				hints: [
					"Your pawn is one square from promotion, and Black's pawn on b2 is still two moves away.",
					"Promote to a queen with check: c8=Q# covers the eighth rank while your king on e6 guards d7, e7 and f7."
				],
				wrong: {
					"c8=N":
						"c8=N underpromotes to a knight that does not check the king, so Black gets time to promote on b1; c8=Q# promotes with checkmate."
				},
				success:
					"c8=Q# promotes with checkmate: the queen covers the eighth rank and your king guards every escape on the seventh."
			},
			{
				fen: "7k/8/8/8/2K3p1/8/8/8 w - - 0 1",
				prompt: "Step into the square of the black pawn to catch it.",
				line: ["Kd4"],
				hints: [
					"The black pawn on g4 needs three moves to promote: g3, g2, then g1.",
					"A king inside the square d1-g4 always catches the pawn; step from c4 into it with Kd4."
				],
				wrong: {
					Kd5: "Kd5 stays outside the square: after ...g3 the pawn outruns the king. Kd4 cuts it off and catches it on g1."
				},
				success:
					"Kd4 steps into the square: after ...g3, your king follows with Ke3 and Kf2 and catches the pawn."
			}
		]
	}
];

export const ENDGAME_PREVIEWS: Readonly<Record<string, { fen: string; move: string }>> = {
	"strategy-opposition": { fen: "8/8/8/8/8/4k3/2K5/8 w - - 0 1", move: "Kc3" },
	"strategy-queen-mate": { fen: "8/8/8/8/8/5K2/3Q4/6k1 w - - 0 1", move: "Qg2#" },
	"strategy-rook-mate": { fen: "8/8/8/8/8/6K1/3R4/6k1 w - - 0 1", move: "Rd1#" },
	"strategy-ladder-mate": { fen: "8/8/8/8/8/5R2/1R4K1/3k4 w - - 0 1", move: "Rf1#" },
	"strategy-promotion-race": { fen: "8/8/8/8/8/3K2p1/8/1k6 w - - 0 1", move: "Ke3" }
};
