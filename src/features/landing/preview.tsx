import { Chess } from "chess.js";
import { ArrowUpRight, ChevronLeft, ChevronRight, RotateCcw } from "lucide-react";
import { useMemo, useState } from "react";
import { Chessboard } from "react-chessboard";
import { BOARD_NOTATION_OPTIONS } from "@/components/app/board-notation";
import { Button } from "@/components/ui/button";
import { lichessAnalysisUrl } from "@/lib/lichess";

// Anderssen vs Kieseritzky, London 1851. A public-domain score, replayed here with
// the same move-list link the app builds for your own games.
const DEMO_PGN =
	"1. e4 e5 2. f4 exf4 3. Bc4 Qh4+ 4. Kf1 b5 5. Bxb5 Nf6 6. Nf3 Qh6 7. d3 Nh5 " +
	"8. Nh4 Qg5 9. Nf5 c6 10. g4 Nf6 11. Rg1 cxb5 12. h4 Qg6 13. h5 Qg5 14. Qf3 Ng8 " +
	"15. Bxf4 Qf6 16. Nc3 Bc5 17. Nd5 Qxb2 18. Bd6 Bxg1 19. e5 Qxa1+ 20. Ke2 Na6 " +
	"21. Nxg7+ Kd8 22. Qf6+ Nxf6 23. Be7#";

interface Replay {
	san: string[];
	positions: string[];
	squares: ({ from: string; to: string } | null)[];
}

function buildReplay(pgn: string): Replay {
	const source = new Chess();
	source.loadPgn(pgn);
	const moves = source.history({ verbose: true });

	const walker = new Chess();
	const replay: Replay = { san: [], positions: [walker.fen()], squares: [null] };

	for (const move of moves) {
		walker.move(move.san);
		replay.san.push(move.san);
		replay.positions.push(walker.fen());
		replay.squares.push({ from: move.from, to: move.to });
	}

	return replay;
}

const REPLAY = buildReplay(DEMO_PGN);

export function Preview() {
	const [ply, setPly] = useState(0);
	// ply is clamped to 0..san.length and positions holds one entry per ply.
	const position = REPLAY.positions[ply]!;
	const played = REPLAY.squares[ply];
	const analysisUrl = useMemo(() => lichessAnalysisUrl(REPLAY.san, ply), [ply]);

	return (
		<div className="mx-auto flex w-full max-w-3xl flex-col items-center gap-6 sm:w-fit sm:flex-row sm:gap-8">
			<div className="w-full max-w-[380px] sm:w-[380px] sm:shrink-0">
				<div className="shadow-lg">
					<Chessboard
						options={{
							position,
							allowDragging: false,
							allowDrawingArrows: false,
							showAnimations: false,
							...BOARD_NOTATION_OPTIONS,
							boardStyle: { borderRadius: "0.5rem", overflow: "hidden" },
							darkSquareStyle: { backgroundColor: "var(--board-dark)" },
							lightSquareStyle: { backgroundColor: "var(--board-light)" },
							squareStyles: played
								? {
										[played.from]: { backgroundColor: "var(--board-highlight)" },
										[played.to]: { backgroundColor: "var(--board-highlight)" }
									}
								: {}
						}}
					/>
				</div>
			</div>

			<div className="mx-auto flex w-full max-w-[380px] min-w-0 flex-col gap-3 sm:mx-0 sm:w-[272px] sm:max-w-none">
				<div>
					<p className="text-sm font-medium">The Immortal Game</p>
					<p className="text-muted-foreground num text-[11px]">
						ply {ply} / {REPLAY.san.length}
					</p>
					<p className="text-muted-foreground mt-1 text-[11px]">
						Anderssen vs Kieseritzky, London 1851. Public domain, like the games you will bring.
					</p>
				</div>

				<div className="flex items-center gap-1.5">
					<Button
						variant="outline"
						size="icon-sm"
						onClick={() => setPly((current) => Math.max(0, current - 1))}
						disabled={ply === 0}
						aria-label="Previous move"
					>
						<ChevronLeft className="size-4" />
					</Button>
					<Button
						variant="outline"
						size="icon-sm"
						onClick={() => setPly((current) => Math.min(REPLAY.san.length, current + 1))}
						disabled={ply === REPLAY.san.length}
						aria-label="Next move"
					>
						<ChevronRight className="size-4" />
					</Button>
					<Button
						variant="ghost"
						size="icon-sm"
						onClick={() => setPly(0)}
						disabled={ply === 0}
						aria-label="Back to the start"
					>
						<RotateCcw className="size-3.5" />
					</Button>
				</div>

				<div className="border-border min-h-9 rounded-md border px-3 py-2">
					<p className="text-muted-foreground num text-[11px] leading-relaxed">
						{ply === 0 ? "Press → to play the game." : REPLAY.san.slice(0, ply).join(" ")}
					</p>
				</div>

				{analysisUrl ? (
					<a
						href={analysisUrl}
						target="_blank"
						rel="noreferrer noopener"
						className="focus-ring bg-primary text-primary-foreground hover:bg-primary/90 inline-flex items-center justify-center gap-1.5 rounded-md px-3 py-2 text-xs font-medium transition-colors"
					>
						Open this position on Lichess
						<ArrowUpRight
							className="size-3.5"
							aria-hidden
						/>
					</a>
				) : null}

				<p className="text-muted-foreground text-[11px] leading-relaxed">
					The board opens where the game stopped. No import, no upload, no paywall: the moves travel
					inside the link.
				</p>
			</div>
		</div>
	);
}
