import type { Lesson } from "../types";

const START_FEN = "rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1";

export const EXTRA_LESSONS: readonly Lesson[] = [
	{
		id: "strategy-interference",
		title: "Interference",
		summary: "Block a defender's line with your own piece to cut the defence.",
		track: "strategies",
		steps: [
			{
				fen: START_FEN,
				prompt:
					"Interference means putting one of your pieces on the line between an enemy defender and the piece or square it protects. The defender can no longer see past your piece, so the piece behind loses its protection. The idea works best with tempo: if the blocking move gives check or attacks the defender itself, the opponent has no time to repair the line. Look for an enemy defender lined up with the piece it guards, and ask whether you can step into the gap.",
				line: [],
				success: "A piece placed between a defender and its target cuts the defence."
			},
			{
				fen: "6k1/8/b7/8/PPn5/8/8/2R3K1 w - - 0 1",
				prompt: "Cut the bishop's defence of the knight on c4 and win a piece.",
				line: ["b5"],
				hints: [
					"The knight on c4 is defended by the bishop on a6 along the diagonal a6-b5-c4.",
					"Push your b4 pawn to b5: it lands on that diagonal and attacks the bishop on a6."
				],
				wrong: {
					Rxc4: "Rxc4 takes the knight, but the bishop on a6 recaptures along a6-b5-c4; play b5 first to cut the defence.",
					a5: "a5 leaves the bishop defending the knight on c4; b5 blocks the line and attacks the bishop."
				},
				success:
					"b5 blocks the bishop's defence of the knight on c4 and attacks the bishop on a6, so Black loses one of the two pieces."
			},
			{
				fen: "4r1k1/8/8/4nN2/8/8/1B6/6K1 w - - 0 1",
				prompt: "The knight on e5 is defended along the e-file. Cut that line with check.",
				line: ["Ne7+"],
				hints: [
					"The knight on e5 is defended only by the rook on e8 along the e-file.",
					"Jump your knight from f5 to e7: it checks the king on g8 and lands between the rook and its knight."
				],
				wrong: {
					Bxe5: "Bxe5 captures the knight, but the rook on e8 recaptures along the e-file; Ne7+ blocks that recapture while giving check.",
					"Nh6+":
						"Nh6+ checks the king but leaves the rook defending the knight on e5; Ne7+ cuts the defence and checks."
				},
				success:
					"Ne7+ blocks the rook's defence of the knight on e5 and checks the king on g8, so the knight falls once the check is answered."
			},
			{
				fen: "6k1/8/8/q3r3/2P5/8/1B4B1/6K1 w - - 0 1",
				prompt: "The rook on e5 is defended along the fifth rank. Cut the defence with check.",
				line: ["Bd5+"],
				hints: [
					"The rook on e5 is defended by the queen on a5 along the fifth rank.",
					"Move your bishop from g2 to d5: it lands between the queen and the rook and checks the king on g8."
				],
				wrong: {
					Ba3: "Ba3 retreats the bishop that attacks the rook and leaves the queen guarding e5; Bd5+ cuts the defence with check.",
					Bf3: "Bf3 gives no check, so Black simply moves the rook out of the attack; Bd5+ blocks the queen's defence while checking."
				},
				success:
					"Bd5+ puts the bishop between the queen on a5 and the rook on e5; the check forces the king to move and Bxe5 wins the rook, with the c4 pawn guarding the bishop."
			}
		]
	},
	{
		id: "strategy-clearance",
		title: "The clearance sacrifice",
		summary: "Move your own blocker out of the way with force so another piece can strike.",
		track: "strategies",
		steps: [
			{
				fen: START_FEN,
				prompt:
					"A clearance sacrifice moves one of your own pieces out of the way, often giving it up, so that another piece can use the square or line it was blocking. The piece you move is the problem: it stands on the mating square or blocks the file or diagonal of a queen, rook or bishop behind it. Clearance works best when the moving piece gives check or attacks something, because the opponent gets no time to close the line again. Ask yourself: if this piece of mine vanished, what would my other pieces do?",
				line: [],
				success:
					"When your own piece is in the way, move it with force and let the piece behind strike."
			},
			{
				fen: "5bk1/5ppp/8/8/4N3/3Q4/8/1B4K1 w - - 0 1",
				prompt: "Your own knight blocks the queen's diagonal to h7. Clear it with check.",
				line: ["Nf6+"],
				hints: [
					"Your knight on e4 blocks the queen's diagonal to h7, where a mate is waiting.",
					"Jump the knight to f6 with check: the diagonal d3-e4-f5-g6-h7 opens for the queen."
				],
				wrong: {
					Nf2: "Nf2 opens the diagonal but gives no check, so Black can play ...g6 and shut it again; Nf6+ forces the reply.",
					Qe3: "Qe3 leaves the knight on e4 blocking the diagonal to h7; Nf6+ clears it with check."
				},
				success:
					"Nf6+ clears the diagonal to h7 with check; after Kh8 or gxf6, Qxh7 is checkmate because the bishop on b1 protects h7."
			},
			{
				fen: "6k1/6bR/6P1/6N1/1B5Q/8/8/6K1 w - - 0 1",
				prompt: "Your own rook stands on the square the queen wants for mate. Clear it with check.",
				line: ["Rh8+"],
				hints: [
					"Your own rook on h7 is standing on the square the queen wants for Qh7#.",
					"Send the rook to h8 with check: the queen on h4 protects h8 along the open h-file, so the king cannot take it."
				],
				wrong: {
					"Rxg7+":
						"Rxg7+ takes the bishop, but after Kxg7 the rook is gone and the mate disappears; Rh8+ clears h7 with check.",
					Ne6: "Ne6 attacks the bishop but does not clear h7 or give check; Rh8+ forces the bishop to h8 and Qh7 is mate."
				},
				success:
					"Rh8+ clears h7 with check; the only reply is Bxh8, the bishop blocks its own king, and Qh7# is mate, protected by the knight on g5 and the pawn on g6."
			},
			{
				fen: "6k1/5ppp/8/6N1/1B6/8/B7/R5K1 w - - 0 1",
				prompt: "Your bishop on a2 blocks the rook's file to the back rank. Clear it with check.",
				line: ["Bxf7+"],
				hints: [
					"The rook on a1 is ready for Ra8#, but your own bishop on a2 blocks the a-file.",
					"Capture the pawn on f7 with the bishop: the check forces the king to h8 and clears the a-file."
				],
				wrong: {
					Bb3: "Bb3 clears the a-file but gives no check, so Black plays ...g6 and the king gains the g7 escape; Bxf7+ forces Kh8 first.",
					Nxf7: "Nxf7 wins a pawn but leaves the bishop on a2 blocking the a-file; Bxf7+ clears it with check."
				},
				success:
					"Bxf7+ clears the a-file with check; the knight on g5 protects the bishop, so the king must go to h8, and Ra8 is mate."
			}
		]
	},
	{
		id: "strategy-x-ray",
		title: "The X-ray",
		summary: "Attack or defend through an enemy piece to the square behind it.",
		track: "strategies",
		steps: [
			{
				fen: START_FEN,
				prompt:
					"An X-ray happens when a rook, bishop or queen attacks or defends a square straight through an enemy piece standing in the way. The front piece looks like it blocks the line, but if it moves or captures, the line opens and the piece behind is hit. X-rays are easy to miss because we stop counting at the first piece on the line: always ask what stands behind it. A rook can even back up a queen sacrifice through the enemy piece that makes the recapture.",
				line: [],
				success: "Look through the first enemy piece on the line to the piece or square behind it."
			},
			{
				fen: "3r2k1/3r1ppp/8/Q7/8/8/8/3R2K1 w - - 0 1",
				prompt: "Your rook x-rays the d8 square through the black rook on d7. Use it to mate.",
				line: ["Qxd8+"],
				hints: [
					"Your rook on d1 supports the d8 square through the black rook on d7.",
					"Capture the rook on d8 with your queen: when the other rook takes back, your rook recaptures through it with mate."
				],
				wrong: {
					Rxd7: "Rxd7 is met by Rxd7: the rooks simply trade and White wins nothing; Qxd8+ sacrifices the queen so the rook recaptures through the x-ray.",
					Qd2: "Qd2 is quiet; Black can trade on d1 and the doubled rooks stay guarded. Qxd8+ uses the rook's x-ray support at once."
				},
				success:
					"Qxd8+ sacrifices the queen; after the forced Rxd8, your rook on d1 recaptures through the square the black rook left, and it is mate."
			},
			{
				fen: "6k1/8/r7/8/n7/8/2B5/R5K1 w - - 0 1",
				prompt:
					"Your rook on a1 x-rays the knight on a4 through to the rook on a6. Win the knight.",
				line: ["Bxa4"],
				hints: [
					"Your rook on a1 attacks the black rook on a6 through the knight on a4, an X-ray.",
					"Capture the knight with your bishop: if the rook takes back, your rook takes the rook through the x-ray."
				],
				wrong: {
					Rxa4: "Rxa4 takes the knight, but the rook on a6 recaptures: you would trade a rook for a knight. Bxa4 wins because the bishop is backed up by the rook through the x-ray.",
					Rb1: "Rb1 abandons the a-file; the bishop alone cannot win the knight, which is defended by the rook on a6. Bxa4 uses the x-ray support."
				},
				success:
					"Bxa4 wins the knight: the bishop is backed up by the rook on a1 through the knight, so if the rook on a6 recaptures, Rxa4 wins the rook."
			},
			{
				fen: "3Rr1k1/5bpp/8/8/1Q6/B7/8/6K1 w - - 0 1",
				prompt:
					"Your rook on d8 x-rays the f8 square through the black rook on e8. Find the mating sacrifice.",
				line: ["Qf8+"],
				hints: [
					"The white rook on d8 backs up the f8 square through the black rook on e8.",
					"Play Qf8+: when the rook on e8 takes the queen, your rook recaptures on f8 through the e8 square with mate."
				],
				wrong: {
					"Rxe8+":
						"Rxe8+ captures the rook, but the bishop on f7 recaptures and the rooks are traded; Qf8+ uses the rook's x-ray support for mate.",
					Qb3: "Qb3 walks into Bxb3 from the bishop on f7; Qf8+ forces Rxf8 and Rxf8 is mate."
				},
				success:
					"Qf8+ backs the queen with the rook on d8 through the black rook on e8; the forced Rxf8 is met by Rxf8#, protected by the bishop on a3."
			}
		]
	},
	{
		id: "strategy-greek-gift",
		title: "The Greek gift sacrifice",
		summary: "Sacrifice the bishop on h7 to drag the castled king into a mating attack.",
		track: "strategies",
		steps: [
			{
				fen: START_FEN,
				prompt:
					"The Greek gift is the classic bishop sacrifice on h7, the pawn in front of a castled king. The bishop takes the pawn with check and gives itself up: after the king captures on h7, the knight jumps to g5 with check, driving the king back, and the queen comes to h5 to threaten mate on h7. The sacrifice works when the defender's own pieces block the king's escape squares and your knight can reach g5 with tempo. Count the defender's resources before you give the bishop: if the attack runs out of steam, you are simply a piece down.",
				line: [],
				success: "Bxh7+ drags the king to h7, Ng5+ checks, and Qh5 brings the mate threat on h7."
			},
			{
				fen: "5rkb/5ppp/8/8/8/3B1N2/8/3Q2K1 w - - 0 1",
				prompt: "The castled king is boxed in by his own pieces. Play the Greek gift sacrifice.",
				line: ["Bxh7+"],
				hints: [
					"The bishop on d3 eyes the pawn on h7, right in front of the castled king.",
					"Capture on h7 with check: the king must take the bishop, and then Ng5+ drives it back."
				],
				wrong: {
					Ng5: "Ng5 attacks h7 but gives Black time for ...g6 to block the bishop's diagonal; Bxh7+ sacrifices with check while the king is not prepared.",
					Bc2: "Bc2 retreats the bishop and gives up the attack; Bxh7+ is the Greek gift that forces the king to h7."
				},
				success:
					"Bxh7+ is the Greek gift: the rook on f8 and the bishop on h8 block Kh8 and Kf8, so Kxh7 is forced, and then Ng5+ drives the king back for Qh5."
			},
			{
				fen: "5r1b/7k/8/8/8/5N2/8/3Q2K1 w - - 0 1",
				prompt: "The king has taken the bishop on h7. Continue the Greek gift with check.",
				line: ["Ng5+"],
				hints: [
					"Jump the knight from f3 to g5: a knight on g5 attacks h7.",
					"The knight check also attacks the pawn on f7 and clears the queen's diagonal to h5."
				],
				wrong: {
					Ne5: "Ne5 is a quiet move; the king stays on h7 and Black gets time to defend.",
					Kg2: "Kg2 is a waiting move and lets Black consolidate; Ng5+ forces the king back and clears the queen's diagonal."
				},
				success:
					"Ng5+ checks the king on h7 and attacks the pawn on f7; when the king retreats to g8, Qh5 threatens Qh7#, with the knight on g5 guarding h7."
			},
			{
				fen: "5rkb/5pp1/8/6NQ/8/8/8/6K1 w - - 0 1",
				prompt: "The knight on g5 guards h7. Finish the Greek gift attack with checkmate.",
				line: ["Qh7#"],
				hints: [
					"The knight on g5 protects h7, and the black pieces block f8 and h8.",
					"Bring the queen from h5 to h7: the queen checks the king on g8 and cannot be taken."
				],
				wrong: {
					Nxf7: "Nxf7 grabs a pawn but the rook on f8 recaptures; Qh7# is mate at once.",
					Qh6: "Qh6 walks into gxh6: the pawn on g7 captures it; Qh7# is mate now because the knight guards h7."
				},
				success:
					"Qh7# is mate: the knight on g5 protects the queen, the queen covers g8 and h8, and the rook on f8, bishop on h8 and pawns on f7 and g7 block every escape."
			}
		]
	},
	{
		id: "strategy-anastasias-mate",
		title: "Anastasia's mate",
		summary: "A rook or queen on the h-file mates with a knight on e7 covering g8 and g6.",
		track: "strategies",
		steps: [
			{
				fen: START_FEN,
				prompt:
					"Anastasia's mate is a checkmate with a rook or queen along the h-file against a king on h7, while your knight on e7 covers the two escape squares g8 and g6. The defender's own pawn on g7 blocks the third escape square. The knight is the star: without it the king simply runs to g8 or g6. When you see a rook or queen that can reach the open h-file and a knight that can jump to e7, look for the mate.",
				line: [],
				success: "A rook or queen on the h-file plus a knight on e7 covers every escape square."
			},
			{
				fen: "8/4N1pk/8/8/8/8/6K1/1R6 w - - 0 1",
				prompt: "Your knight on e7 is in place. Deliver Anastasia's mate with the rook.",
				line: ["Rh1#"],
				hints: [
					"Your knight on e7 already covers g8 and g6, the king's escape squares.",
					"Bring the rook from b1 to h1: the h-file is open to the king on h7."
				],
				wrong: {
					Nf5: "Nf5 gives up the knight's grip on g6 and g8 and is not check; Rh1# uses the knight on e7 to cover both squares.",
					Rg1: "Rg1 does not check the king on h7; Rh1# checks along the open h-file."
				},
				success:
					"Rh1# is Anastasia's mate: the rook checks along the h-file, the knight on e7 covers g8 and g6, and the pawn on g7 blocks g7."
			},
			{
				fen: "8/4N1pk/8/8/8/8/6K1/Q7 w - - 0 1",
				prompt: "Your knight on e7 is in place. Deliver Anastasia's mate with the queen.",
				line: ["Qh1#"],
				hints: [
					"The knight on e7 covers g8 and g6, and the pawn on g7 takes away g7.",
					"Move the queen from a1 to h1, where it checks the king along the open h-file."
				],
				wrong: {
					Nf5: "Nf5 abandons the knight's control of g8 and g6; Qh1# mates because the knight stays on e7.",
					"Qb1+":
						"Qb1+ checks along the diagonal, but the king can step to h8; Qh1# checks along the open h-file where the knight on e7 covers every escape."
				},
				success:
					"Qh1# is Anastasia's mate: the queen checks on the h-file, the knight on e7 guards g8 and g6, and the king has no escape."
			},
			{
				fen: "8/4N1pk/8/8/R7/8/8/6K1 w - - 0 1",
				prompt: "Your knight on e7 is in place. Deliver Anastasia's mate with the rook.",
				line: ["Rh4#"],
				hints: [
					"Your knight on e7 covers g8 and g6, and the pawn on g7 covers g7.",
					"Slide the rook from a4 to h4: it checks the king on h7 up the open h-file."
				],
				wrong: {
					Ra7: "Ra7 does not check the king: your own knight on e7 and the pawn on g7 block the seventh rank; Rh4# mates along the h-file.",
					Nf5: "Nf5 is not check and releases the knight's control of g6 and g8; Rh4# keeps the knight on e7."
				},
				success:
					"Rh4# is Anastasia's mate: the rook checks along the h-file, the knight on e7 covers g8 and g6, and the pawn on g7 blocks the last escape."
			}
		]
	},
	{
		id: "strategy-windmill",
		title: "The windmill",
		summary:
			"A protected rook captures with discovered check again and again while the king moves back and forth.",
		track: "strategies",
		steps: [
			{
				fen: START_FEN,
				prompt:
					"The windmill is a repeating discovered check. A rook gives check to the enemy king; when the king steps aside, the rook moves away with a capture and uncovers a check from a bishop or queen behind it. The king must step back, and the rook swings again, taking a new piece on every swing. The bishop that powers the checks is the engine, and the rook is protected by it. Once the windmill starts, the defender can only watch while the rook collects material.",
				line: [],
				success:
					"A protected rook captures with discovered check again and again while the king is forced to move."
			},
			{
				fen: "5rk1/5ppp/8/8/8/6R1/1B6/6K1 w - - 0 1",
				prompt: "Your bishop protects g7. Start the windmill with check.",
				line: ["Rxg7+"],
				hints: [
					"Your bishop on b2 protects the g7 square, and the rook on g3 is ready to take the pawn.",
					"Capture on g7 with check: the rook is safe because the bishop on b2 defends g7."
				],
				wrong: {
					Rg5: "Rg5 is quiet and lets Black defend; Rxg7+ starts the windmill with check.",
					Ra3: "Ra3 leaves the g-file; Rxg7+ captures with check and stays protected by the bishop on b2."
				},
				success:
					"Rxg7+ starts the windmill: the bishop on b2 protects the rook, so the king cannot take it and must go to h8; then Rxf7 discovers check from the bishop while attacking the rook on f8."
			},
			{
				fen: "5r1k/5pRp/8/8/8/8/1B6/6K1 w - - 0 1",
				prompt:
					"The king is on h8 and your rook blocks the bishop. Keep the windmill going with check.",
				line: ["Rxf7+"],
				hints: [
					"The rook on g7 blocks the bishop on b2 from checking the king on h8.",
					"Move the rook to f7: it captures the pawn, opens the bishop's diagonal to h8, and attacks the rook on f8."
				],
				wrong: {
					"Rxh7+":
						"Rxh7+ lets the king take the rook: after Kxh7 nothing protects h7. Rxf7+ captures with discovered check and attacks the rook on f8.",
					"Rg8+": "Rg8+ lets Kxg8; Rxf7+ gives discovered check and attacks the rook on f8."
				},
				success:
					"Rxf7+ captures the pawn with a discovered check from the bishop on b2 and attacks the rook on f8; after the king goes back to g8, the rook can swing again."
			},
			{
				fen: "5r1k/5qRp/8/8/8/8/1B6/6K1 w - - 0 1",
				prompt: "The king is on h8 and your rook blocks the bishop. Swing again and win the queen.",
				line: ["Rxf7+"],
				hints: [
					"The rook on g7 blocks the bishop on b2 from checking the king on h8.",
					"Capture the queen on f7: the rook leaves g7, so the bishop checks h8, and the rook also attacks the rook on f8."
				],
				wrong: {
					"Rxh7+":
						"Rxh7+ lets Kxh7: h7 is not protected, so the rook is lost. Rxf7+ uses the discovered check to win the queen.",
					"Rg8+": "Rg8+ lets Kxg8; Rxf7+ wins the queen with discovered check."
				},
				success:
					"Rxf7+ captures the queen with a discovered check from the bishop on b2; the black king must move back to g8 and the windmill has won the queen."
			}
		]
	}
];

export const EXTRA_PREVIEWS: Readonly<Record<string, { fen: string; move: string }>> = {
	"strategy-interference": { fen: "8/8/8/8/8/2n3k1/2R5/1N2b1K1 w - - 0 1", move: "Nd2" },
	"strategy-clearance": { fen: "8/8/8/8/8/2r5/2N3k1/1KR5 w - - 0 1", move: "Ne1+" },
	"strategy-x-ray": { fen: "8/8/8/8/8/3q2k1/3r4/1Q1RK3 w - - 0 1", move: "Qxd3+" },
	"strategy-greek-gift": { fen: "8/8/8/8/8/5p2/4B1k1/3NK3 w - - 0 1", move: "Bxf3+" },
	"strategy-anastasias-mate": { fen: "8/8/8/8/8/5N2/4K1k1/1R6 w - - 0 1", move: "Rg1+" },
	"strategy-windmill": { fen: "8/8/8/8/8/6k1/1R4p1/5BK1 w - - 0 1", move: "Rxg2+" }
};
