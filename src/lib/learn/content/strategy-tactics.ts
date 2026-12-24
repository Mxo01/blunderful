import type { Lesson } from "../types";

const START_FEN = "rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1";

export const TACTIC_LESSONS: readonly Lesson[] = [
	{
		id: "strategy-deflection",
		title: "Deflection",
		summary: "Force a defender away from the square it guards, then strike that square.",
		track: "strategies",
		steps: [
			{
				fen: START_FEN,
				prompt:
					"Deflection drives an enemy piece off the square or line it is guarding. The usual tool is a forcing sacrifice: you offer a piece where the defender must capture it with check or mate threat, and once the defender leaves its post the square it protected is open. Look for a piece that is tied to one key square, then ask whether a sacrifice with tempo can pull it away.",
				line: [],
				success:
					"A forcing sacrifice pulls the defender off its post, and the square it guarded falls."
			},
			{
				fen: "5rk1/5ppp/6N1/q5N1/8/1Q6/8/4R1K1 w - - 0 1",
				prompt:
					"The rook on f8 is the only piece holding the back rank. Deflect it with a queen sacrifice and force mate.",
				line: ["Qxf7+"],
				hints: [
					"The rook on f8 must leave its square for Re8 to be mate, and the knight on g5 guards f7 so the king cannot take there.",
					"Sacrifice the queen on f7 with check: after Rxf7, Re8+ forces Rf8 and Rxf8 is mate."
				],
				wrong: {
					Qb8: "Qb8?? drops the queen to Rxb8, because the rook on f8 still controls the eighth rank. Sacrifice on f7 with check so the rook is forced off its post first."
				},
				success:
					"Qxf7+ deflects the rook from f8: after Rxf7 Re8+ Rf8, Rxf8 is mate because the knight on g6 protects f8 and covers h8."
			},
			{
				fen: "5rk1/5ppp/6N1/q5N1/2B5/8/8/4R1K1 w - - 0 1",
				prompt:
					"The rook on f8 guards the back rank. Deflect it from its post with a bishop sacrifice and force mate.",
				line: ["Bxf7+"],
				hints: [
					"The bishop on c4 eyes f7, where the pawn shields the rook on f8; the knights on g5 and g6 cover f7 and f8.",
					"Play Bxf7+! After Rxf7, Re8+ forces Rf8 and Rxf8 is mate because the knight on g6 guards f8."
				],
				wrong: {
					Re8: "Re8 attacks the rook on f8, but it is not check because that rook blocks the eighth rank; Black simply plays Rxe8. Bxf7+ deflects the rook with check."
				},
				success:
					"Bxf7+ forces the rook to capture on f7; Re8+ Rf8 Rxf8 is mate, with the knight on g6 protecting f8 and covering h8."
			},
			{
				fen: "7k/6pp/8/6N1/7Q/1R6/p5K1/1q6 w - - 0 1",
				prompt:
					"The queen on b1 guards h7 along the long diagonal. Deflect her with a rook sacrifice and mate.",
				line: ["Rb8+"],
				hints: [
					"Your queen on h4 and knight on g5 are ready for Qxh7#, but the black queen on b1 guards h7 along b1-c2-d3-e4-f5-g6-h7.",
					"Play Rb8+! The check along the eighth rank forces Qxb8, which leaves the h7 diagonal, and then Qxh7 is mate."
				],
				wrong: {
					Rxb1: "Rxb1? meets axb1=Q: the pawn on a2 recaptures on b1 and promotes with check, so White loses the rook. Deflect the queen with Rb8+ instead.",
					"Qxh7+":
						"Qxh7+? allows Qxh7: the black queen still guards h7 along the long diagonal. Force her off that diagonal first with Rb8+."
				},
				success:
					"Rb8+ deflects the queen onto b8; Qxh7 is mate because the knight on g5 protects h7 and the queen on h7 covers g8."
			}
		]
	},
	{
		id: "strategy-decoy",
		title: "The decoy",
		summary: "Lure an enemy piece onto a square where your next tactic hits it.",
		track: "strategies",
		steps: [
			{
				fen: START_FEN,
				prompt:
					"A decoy sacrifice lures an enemy piece, often the king, onto a square where it becomes vulnerable. Unlike deflection, which drives a defender away from its post, a decoy pulls the piece toward you: you give up material on a square that compels the capture, then the lured piece is forked, skewered or mated. Look for a piece you want to hit and ask where it would have to stand for your next move to strike it.",
				line: [],
				success:
					"A decoy sacrifice drags an enemy piece onto the square where your next tactic hits it."
			},
			{
				fen: "7k/6p1/3q4/8/8/6N1/1Q6/R5K1 w - - 0 1",
				prompt:
					"Decoy the king onto g7 so your knight forks it with the queen. Sacrifice your queen on g7 with check.",
				line: ["Qxg7+"],
				hints: [
					"The knight on g3 can reach f5 with check, but only if the king is drawn from h8 to g7 first.",
					"Play Qxg7+!; the king has to capture, and then Nf5+ forks the king on g7 and the queen on d6."
				],
				wrong: {
					Nf5: "Nf5 attacks the queen on d6, but it gives no check, so Black simply moves the queen away. Sacrifice on g7 first to drag the king onto the fork square.",
					"Qb8+":
						"Qb8+ lets the king slip to h7; Qxg7+ forces Kxg7 and then Nf5+ forks king and queen."
				},
				success:
					"Qxg7+ decoys the king onto g7; after Nf5+, the knight forks the king and the queen on d6, winning the queen for a knight."
			},
			{
				fen: "3q2k1/5p1p/8/8/6N1/8/8/Q3R1K1 w - - 0 1",
				prompt:
					"Decoy the queen onto e8 with a rook sacrifice so your knight forks king and queen.",
				line: ["Re8+"],
				hints: [
					"The knight on g4 can jump to f6 with check, but the queen on d8 is not standing on a square the knight attacks yet.",
					"Play Re8+! The queen must capture on e8, and then Nf6+ forks the king on g8 and the queen on e8."
				],
				wrong: {
					"Nf6+":
						"Nf6+ is only a check: the queen on d8 is not on a fork square, so she stays safe. Re8+ lures her onto e8 first."
				},
				success:
					"Re8+ decoys the queen onto e8; Nf6+ forks the king on g8 and the queen on e8, so the queen falls."
			},
			{
				fen: "R5rk/5ppp/8/8/8/8/8/Q5K1 w - - 0 1",
				prompt: "Decoy the king onto g8 with your rook, then mate with the queen on a8.",
				line: ["Rxg8+"],
				hints: [
					"Your rook on a8 and the black rook on g8 face each other along the eighth rank; the black king on h8 hides behind its own rook.",
					"Play Rxg8+! The king must capture on g8, and then Qa8# mates along the open eighth rank."
				],
				wrong: {
					Rb8: "Rb8 attacks along the rank, but the black rook on g8 simply captures it with Rxb8 because the rook is not check. Rxg8+ lures the king onto g8 first.",
					Qb1: "Qb1 keeps the queen passive while the rook on g8 holds the back rank. Rxg8+ drags the king onto g8 so Qa8 is mate."
				},
				success:
					"Rxg8+ decoys the king onto g8; Qa8 is mate along the eighth rank while the pawns on f7, g7 and h7 block every escape."
			}
		]
	},
	{
		id: "strategy-removing-the-defender",
		title: "Removing the defender",
		summary: "Capture the piece guarding the mate square, then finish.",
		track: "strategies",
		steps: [
			{
				fen: START_FEN,
				prompt:
					"Removing the defender means taking out the piece that guards the square or piece you want to attack. Find the defender first: the piece that stops your mate or protects your target. Then check whether you can capture it, especially with check, or whether trading a piece for it leaves the target undefended and the mate ready.",
				line: [],
				success: "Take the piece that guards the target, and the target falls."
			},
			{
				fen: "6bk/7p/5n2/8/3B4/8/8/6K1 w - - 0 1",
				prompt:
					"The knight on f6 guards h7 and blocks your bishop's diagonal. Remove it with checkmate.",
				line: ["Bxf6#"],
				hints: [
					"The black king on h8 has no flight squares: its own bishop on g8 blocks g8, and the pawn on h7 blocks h7.",
					"Capture the knight on f6 with your bishop: Bxf6 checks along the g7-h8 diagonal and covers g7, while g8 stays blocked."
				],
				wrong: {
					Be5: "Be5 retreats and leaves the knight on f6 alive. Bxf6 removes the defender and mates immediately along the g7-h8 diagonal."
				},
				success:
					"Bxf6# removes the knight guarding h7; the bishop checks on the g7-h8 diagonal and the king has no flight square."
			},
			{
				fen: "6bk/7p/5n2/8/8/8/1Q6/6K1 w - - 0 1",
				prompt: "Remove the knight on f6 that guards h7 with your queen, giving mate.",
				line: ["Qxf6#"],
				hints: [
					"The queen on b2 attacks f6 along the b2-c3-d4-e5-f6 diagonal.",
					"Play Qxf6#: the queen lands on f6, checks along f6-g7-h8 and every escape is blocked."
				],
				wrong: {
					Qb8: "Qb8 attacks the bishop on g8, not the defender on f6, so the knight still guards h7 and no mate follows. Qxf6 removes the defender with mate."
				},
				success:
					"Qxf6# removes the knight defending h7; the queen checks along the diagonal to h8 and the king is boxed in by its own bishop and pawn."
			},
			{
				fen: "4r1k1/5ppp/8/8/8/8/8/4R1K1 w - - 0 1",
				prompt: "The rook on e8 holds the back rank. Remove it with checkmate.",
				line: ["Rxe8#"],
				hints: [
					"White and black rooks face each other on the e-file; the black rook on e8 is the only piece guarding the eighth rank.",
					"Capture it: Rxe8+ removes the defender and checks along the eighth rank, while the pawns on f7, g7 and h7 block every escape."
				],
				wrong: {
					Re7: "Re7 leaves the black rook on e8 and does not check; Rxe8# removes the defender and mates."
				},
				success:
					"Rxe8# removes the rook that guarded the eighth rank; the checking rook has the whole rank and the black king is trapped behind its own pawns."
			}
		]
	},
	{
		id: "strategy-overloading",
		title: "Overloading",
		summary: "Attack two things guarded by one piece so it cannot save both.",
		track: "strategies",
		steps: [
			{
				fen: START_FEN,
				prompt:
					"An overloaded piece is a defender with too many jobs: it guards two pieces or covers a piece and a key square or mate threat. Attack one of those responsibilities: if the defender recaptures or stays, it abandons the other, and if it refuses the capture, the first target is simply won. Look for a single piece standing between two threats.",
				line: [],
				success: "One defender cannot guard two targets: take what it leaves behind."
			},
			{
				fen: "7k/p5pp/8/Rr4N1/7Q/8/6K1/1q6 w - - 0 1",
				prompt:
					"The black queen guards both the rook on b5 and the h7 pawn. Take the rook and win.",
				line: ["Rxb5"],
				hints: [
					"The queen on b1 holds the long diagonal b1-c2-d3-e4-f5-g6-h7, and she also defends the rook on b5 along the b-file.",
					"Capture the rook with Rxb5! If Qxb5 she leaves the diagonal and Qxh7 is mate; if she does not take, you keep the rook."
				],
				wrong: {
					"Qxh7+":
						"Qxh7+? allows Qxh7: the queen on b1 still guards h7 along the long diagonal. Take the rook with Rxb5 first to overload her."
				},
				success:
					"Rxb5 overloads the queen: Qxb5 leaves the h7 diagonal and Qxh7 is mate, while declining loses the rook."
			},
			{
				fen: "3q2k1/5ppp/8/3n4/8/1Q6/8/3R2K1 w - - 0 1",
				prompt:
					"The black queen guards the knight on d5 and the b8 mating square. Win the knight by overloading her.",
				line: ["Rxd5"],
				hints: [
					"The queen on d8 protects the knight on d5 down the d-file, and also stops Qb8# by controlling b8.",
					"Capture the knight with Rxd5! If Qxd5 she leaves the eighth rank and Qb8+ forces Qd8, when Qxd8 is mate; otherwise you have won a piece."
				],
				wrong: {
					Qb8: "Qb8? loses the queen to Qxb8 because the black queen still controls b8. Rxd5 overloads her first: Qxd5 allows Qb8+ Qd8 Qxd8#, while declining loses the knight."
				},
				success:
					"Rxd5 overloads the queen: if Qxd5, Qb8+ forces Qd8 and Qxd8 is mate; if not, the knight is won."
			},
			{
				fen: "7k/5rpp/6b1/6N1/7Q/8/8/5RK1 w - - 0 1",
				prompt:
					"The bishop on g6 guards both the rook on f7 and the h7 pawn. Capture the rook and overload it.",
				line: ["Rxf7"],
				hints: [
					"The bishop on g6 protects the rook on f7 and also holds the h7 pawn that blocks the king; the knight on g5 protects h7.",
					"Play Rxf7! If the bishop recaptures on f7 it leaves h7 undefended and Qxh7 is mate, otherwise you keep the rook."
				],
				wrong: {
					"Qxh7+":
						"Qxh7+? Bxh7 removes the queen because the bishop on g6 guards h7. Capture the rook on f7 with Rxf7 first to overload the bishop."
				},
				success:
					"Rxf7 overloads the bishop on g6: Bxf7 leaves h7 undefended and Qxh7 is mate, while any other reply loses the rook."
			}
		]
	},
	{
		id: "strategy-zwischenzug",
		title: "Zwischenzug",
		summary: "Insert a forcing in-between move before recapturing.",
		track: "strategies",
		steps: [
			{
				fen: START_FEN,
				prompt:
					"A zwischenzug, or in-between move, is a forcing move played in the middle of an exchange instead of recapturing at once. When the opponent captures a piece, the recapture can often wait: play a check, a fork or a mate threat first, gain a tempo or win material, and only then come back to the recapture. Always ask whether the immediate recapture is really urgent.",
				line: [],
				success: "When a recapture can wait, insert a forcing check first."
			},
			{
				fen: "6k1/5ppp/8/3n4/2P5/8/8/4R1K1 w - - 0 1",
				prompt:
					"Black's knight just took on d5 and your pawn can recapture. Skip the recapture and deliver mate instead.",
				line: ["Re8#"],
				hints: [
					"The pawn on c4 attacks the knight on d5, but there is something stronger: the back rank is open.",
					"Play Re8#: the rook checks along the eighth rank, and the pawns on f7, g7 and h7 trap the king."
				],
				wrong: {
					cxd5: "cxd5 takes the knight, but it spends the move on material and misses the forced mate. Re8# uses the open back rank immediately."
				},
				success:
					"Re8# skips the recapture and mates on the back rank; the knight on d5 is irrelevant once the king is trapped."
			},
			{
				fen: "6k1/5ppp/2q3N1/4n3/3P4/8/8/6K1 w - - 0 1",
				prompt:
					"Black's knight took on e5 and your pawn or knight can recapture it. Insert a check that forks the king and queen instead.",
				line: ["Ne7+"],
				hints: [
					"The knight on g6 is attacked by both the queen on c6 and the knight on e5; moving it with check changes everything.",
					"Play Ne7+! from g6: the knight checks the king on g8 and attacks the queen on c6, so after the king moves you win the queen."
				],
				wrong: {
					Nxe5: "Nxe5 wins a knight but lets the queen move away. Ne7+ forces the king to move while attacking the queen on c6, so the queen falls.",
					dxe5: "dxe5 wins the knight but gives Black time to save the queen. The in-between check Ne7+ forks king and queen at once."
				},
				success:
					"Ne7+ inserts a check before the recapture: it forks the king on g8 and the queen on c6, so the queen is won for the knight."
			},
			{
				fen: "r3k3/5ppp/8/1N2n3/3P4/8/8/6K1 w - - 0 1",
				prompt:
					"Black's knight on e5 is hanging to your pawn. Instead of recapturing, insert a fork of king and rook.",
				line: ["Nc7+"],
				hints: [
					"The knight on b5 can jump to c7, where it checks the king on e8 and attacks the rook on a8 at the same time.",
					"Play Nc7+! The knight check cannot be blocked, and once the king moves, Nxa8 wins the rook."
				],
				wrong: {
					dxe5: "dxe5 wins only a knight; Nc7+ forks the king on e8 and the rook on a8, winning the rook instead."
				},
				success:
					"Nc7+ is the in-between check: it forks the king on e8 and the rook on a8, so after the king moves Nxa8 wins the rook."
			}
		]
	},
	{
		id: "strategy-double-check",
		title: "Double check",
		summary: "Check with two pieces at once so only the king can move.",
		track: "strategies",
		steps: [
			{
				fen: START_FEN,
				prompt:
					"A double check happens when two of your pieces give check at the same time, usually because one piece moves out of the way of a line piece while also attacking the king itself. In double check the opponent cannot block or capture both checking pieces, so only a king move can answer. That makes double check a forcing tool for mates and queen forks.",
				line: [],
				success:
					"In double check only the king can answer, so look for mate or a fork of a loose piece."
			},
			{
				fen: "3rkb2/3p1ppp/3B4/8/4N3/8/8/4R1K1 w - - 0 1",
				prompt:
					"Move your knight so it checks the king while uncovering your rook: double checkmate.",
				line: ["Nf6#"],
				hints: [
					"Your knight on e4 blocks the rook on e1 from checking the king on e8.",
					"Play Nf6#! from e4: the knight attacks e8 itself and clears the e-file for the rook, while the king has no escape square."
				],
				wrong: {
					"Ng5+":
						"Ng5+ gives only the discovered rook check, so Black can interpose on e7 and survive; Nf6# adds the knight's own check and mates."
				},
				success:
					"Nf6# is double checkmate: the knight checks e8 directly, the rook checks down the open e-file, and the king has no move or capture that stops both."
			},
			{
				fen: "4k3/3q1p2/8/8/4N3/8/8/4R1K1 w - - 0 1",
				prompt: "Give double check with your knight so it also forks the queen on d7.",
				line: ["Nf6+"],
				hints: [
					"The knight on e4 blocks your rook on e1; moving it to f6 checks the king on e8 twice and hits d7.",
					"Play Nf6+! The king must move, and then Nxd7 wins the queen."
				],
				wrong: {
					"Nd6+":
						"Nd6+ is also double check, but it does not attack the queen; Nf6+ forks the king and the queen on d7."
				},
				success:
					"Nf6+ is double check with a fork: the king must move, and then Nxd7 wins the queen."
			},
			{
				fen: "3rkb2/3Npp2/8/1B6/8/8/8/6K1 w - - 0 1",
				prompt: "Uncover your bishop and check with the knight at the same time: double checkmate.",
				line: ["Nf6#"],
				hints: [
					"Your knight on d7 blocks the bishop on b5 from checking the king on e8.",
					"Play Nf6#! from d7: the knight checks e8 and uncovers the bishop's diagonal b5-c6-d7-e8 while the king is boxed in."
				],
				wrong: {
					"Nb6+":
						"Nb6+ gives only the bishop's discovered check, so Black can interpose with Rd7 and survive; Nf6# adds the knight's check and covers the exits."
				},
				success:
					"Nf6# is double checkmate: the knight checks e8, the bishop checks along b5-c6-d7-e8, and the rook, bishop and pawns block every escape."
			}
		]
	},
	{
		id: "strategy-smothered-mate",
		title: "The smothered mate",
		summary: "A knight mates a king boxed in by its own pieces.",
		track: "strategies",
		steps: [
			{
				fen: START_FEN,
				prompt:
					"The smothered mate is a knight checkmate against a king whose own pieces block every escape square. The classic picture is the black king on h8 with its own rook or knight on g8 and pawns on g7 and h7: the knight jumps to f7 with check and the king has nowhere to go. Sometimes a queen sacrifice on g8 forces a black piece to take on g8 and complete the smother.",
				line: [],
				success: "A knight checks a king whose own pieces smother every escape square."
			},
			{
				fen: "6rk/6pp/8/6N1/8/8/8/6K1 w - - 0 1",
				prompt:
					"The black king is smothered by its own rook and pawns. Deliver checkmate with your knight.",
				line: ["Nf7#"],
				hints: [
					"The rook on g8 blocks g8 and the pawns on g7 and h7 block the other escapes, so the king on h8 has no flight square.",
					"Jump from g5 to f7: the knight on f7 checks h8 and cannot be captured."
				],
				wrong: {
					Nxh7: "Nxh7 takes a pawn but gives no check and lets the king escape. Nf7# checks the cornered king and mates at once."
				},
				success:
					"Nf7# is smothered mate: the knight checks h8 while the rook on g8 and the pawns on g7 and h7 block every square."
			},
			{
				fen: "6nk/6pp/8/4N3/8/8/8/6K1 w - - 0 1",
				prompt:
					"The king is boxed in by its own knight and pawns. Deliver checkmate with your knight.",
				line: ["Nf7#"],
				hints: [
					"The knight on g8 blocks g8 and the pawns on g7 and h7 take away g7 and h7.",
					"Play Nf7# from e5: the knight checks h8 and no black piece can capture it or cover the square."
				],
				wrong: {
					Nf3: "Nf3 is a quiet knight move and releases the attack; Nf7# checks the smothered king and mates."
				},
				success:
					"Nf7# is smothered mate: the knight on f7 checks h8, the knight on g8 blocks g8, and the pawns on g7 and h7 take away the rest."
			},
			{
				fen: "5r1k/6pp/4Q2N/8/8/8/8/6K1 w - - 0 1",
				prompt:
					"Sacrifice your queen on g8 to make the rook smother its own king, then mate with the knight on f7.",
				line: ["Qg8+"],
				hints: [
					"The rook on f8 and the pawns on g7 and h7 already crowd the king on h8; the knight on h6 guards g8 and f7.",
					"Play Qg8+! The rook is forced to take on g8, then Nf7# is smothered mate."
				],
				wrong: {
					"Nf7+":
						"Nf7+? meets Rxf7 because the rook on f8 still guards f7. Qg8+ first lures the rook onto g8, freeing f7 for mate."
				},
				success:
					"Qg8+ forces Rxg8; Nf7# is smothered mate because the rook on g8 blocks g8, the pawns on g7 and h7 block the rest, and the knight checks h8."
			}
		]
	}
];

export const TACTIC_PREVIEWS: Readonly<Record<string, { fen: string; move: string }>> = {
	"strategy-deflection": { fen: "8/8/8/8/8/6k1/1Q4r1/4K1R1 w - - 0 1", move: "Rxg2+" },
	"strategy-decoy": { fen: "8/8/8/8/8/3q2k1/8/3NR1K1 w - - 0 1", move: "Re3+" },
	"strategy-removing-the-defender": {
		fen: "8/8/8/8/8/4r1k1/8/4R1K1 w - - 0 1",
		move: "Rxe3+"
	},
	"strategy-overloading": { fen: "8/8/8/8/8/1r1q2k1/2Q5/1R4K1 w - - 0 1", move: "Rxb3" },
	"strategy-zwischenzug": { fen: "8/8/8/8/8/8/1K4k1/3q1N2 w - - 0 1", move: "Ne3+" },
	"strategy-double-check": { fen: "8/8/8/8/8/4k3/3N4/2B3K1 w - - 0 1", move: "Nf1+" },
	"strategy-smothered-mate": { fen: "8/8/8/8/8/1N6/1pp1N1K1/1kr5 w - - 0 1", move: "Nc3#" }
};
