import { Chess, type Square } from "chess.js";
import { Check, RefreshCw } from "lucide-react";
import { useEffect, useId, useMemo, useState, type CSSProperties } from "react";
import {
	Chessboard,
	type Arrow,
	type PieceDropHandlerArgs,
	type PieceHandlerArgs,
	type SquareHandlerArgs
} from "react-chessboard";
import { BOARD_NOTATION_OPTIONS } from "@/components/app/board-notation";
import { EmptyState } from "@/components/app/empty-state";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import {
	dayKey,
	fetchDailyPuzzle,
	formatSolveTime,
	readDailyPuzzleSolve,
	writeDailyPuzzleSolve,
	type DailyPuzzle,
	type DailyPuzzleFailure,
	type DailyPuzzleLastMove,
	type DailyPuzzleMove,
	type DailyPuzzleSolve,
	type PieceColor
} from "@/lib/learn/daily-puzzle";
import { playMoveSound } from "@/lib/learn/sound";

const AUTO_REPLY_DELAY_MS = 450;
const PROMOTIONS = ["q", "r", "b", "n"] as const;
const START_LABEL = "Start puzzle";
const WRONG_MOVE_FEEDBACK = "That is not the puzzle's move. Try again.";
const ILLEGAL_MOVE_FEEDBACK = "That move is not legal.";
const NETWORK_ERROR_MESSAGE =
	"Could not reach Lichess to load today's puzzle. Check your connection.";
const INVALID_ERROR_MESSAGE = "Lichess returned a puzzle that could not be read. Try again later.";
const COLOR_LABELS: Readonly<Record<PieceColor, string>> = { w: "White", b: "Black" };
const PLAY_COUNT_LOCALE = "en-GB";
// Lichess-style click-to-move markers: dark translucent dot on empty squares,
// ring around capturable pieces; readable over both square colours and themes.
const MOVE_MARKER_COLOR = "rgba(0, 0, 0, 0.3)";
const LAST_MOVE_ARROW_COLOR = "#eab308";
const SELECTED_SQUARE_STYLE: CSSProperties = {
	backgroundColor: "var(--board-highlight)"
};
const MOVE_DESTINATION_STYLE: CSSProperties = {
	backgroundImage: `radial-gradient(circle, ${MOVE_MARKER_COLOR} 0%, ${MOVE_MARKER_COLOR} 22%, transparent 23%)`
};
const CAPTURE_DESTINATION_STYLE: CSSProperties = {
	backgroundImage: `radial-gradient(circle, transparent 0%, transparent 68%, ${MOVE_MARKER_COLOR} 69%, ${MOVE_MARKER_COLOR} 80%, transparent 81%)`
};

interface CandidateMove {
	uci: string;
	from: Square;
	to: Square;
	fen: string;
	capture: boolean;
}

function legalCandidates(fen: string, from: string, to: string): CandidateMove[] {
	const seen = new Set<string>();
	const candidates: CandidateMove[] = [];
	for (const promotion of PROMOTIONS) {
		const game = new Chess(fen);
		try {
			const move = game.move({ from, to, promotion });
			const uci = `${move.from}${move.to}${move.promotion ?? ""}`;
			if (seen.has(uci)) continue;
			seen.add(uci);
			candidates.push({
				uci,
				from: move.from,
				to: move.to,
				fen: game.fen(),
				capture: move.captured !== undefined
			});
		} catch {
			// Illegal for this promotion choice; try the next one.
		}
	}
	return candidates;
}

function legalDestinations(fen: string, from: Square): Map<string, boolean> {
	const destinations = new Map<string, boolean>();
	const moves = new Chess(fen).moves({ square: from, verbose: true });
	for (const move of moves) {
		const capture = move.captured !== undefined;
		destinations.set(move.to, (destinations.get(move.to) ?? false) || capture);
	}
	return destinations;
}

function applySolutionMove(
	fen: string,
	move: DailyPuzzleMove
): { fen: string; captured: boolean } | null {
	const game = new Chess(fen);
	try {
		const played = game.move(move.san);
		return { fen: game.fen(), captured: played.captured !== undefined };
	} catch {
		return null;
	}
}

function elapsedSecondsSince(startedAt: number): number {
	return Math.max(0, Math.round((Date.now() - startedAt) / 1000));
}

type LoadState =
	| { status: "loading" }
	| { status: "error"; reason: DailyPuzzleFailure }
	| { status: "ready"; puzzle: DailyPuzzle };

export function DailyPuzzleSection() {
	const headingId = useId();
	const day = useMemo(() => dayKey(), []);
	const [solve, setSolve] = useState<DailyPuzzleSolve | null>(() => readDailyPuzzleSolve(day));
	const [loadState, setLoadState] = useState<LoadState>({ status: "loading" });
	const [attempt, setAttempt] = useState(0);

	useEffect(() => {
		if (solve !== null) return;
		let active = true;
		const controller = new AbortController();
		void fetchDailyPuzzle(controller.signal).then((result) => {
			if (!active) return;
			setLoadState(
				result.status === "ready"
					? { status: "ready", puzzle: result.puzzle }
					: { status: "error", reason: result.reason }
			);
		});
		return () => {
			active = false;
			controller.abort();
		};
	}, [attempt, solve]);

	function handleRetry() {
		setLoadState({ status: "loading" });
		setAttempt((count) => count + 1);
	}

	function handleSolved(elapsedSeconds: number) {
		writeDailyPuzzleSolve(day, elapsedSeconds);
		setSolve({ solved: true, elapsedSeconds });
	}

	return (
		<section
			aria-labelledby={headingId}
			className="mt-6 flex min-w-0 flex-col gap-4 sm:mt-8"
		>
			<div className="flex flex-col gap-1">
				<h2
					id={headingId}
					className="text-lg font-semibold tracking-tight"
				>
					Daily puzzle
				</h2>
				<p className="text-muted-foreground max-w-2xl text-sm leading-relaxed sm:text-xs">
					One puzzle from Lichess every day. Find the best move for the side to move.
				</p>
			</div>
			{solve !== null ? (
				<SolvedPanel elapsedSeconds={solve.elapsedSeconds} />
			) : loadState.status === "loading" ? (
				<LoadingCard />
			) : loadState.status === "error" ? (
				<ErrorCard
					reason={loadState.reason}
					onRetry={handleRetry}
				/>
			) : (
				<PuzzlePlayer
					key={loadState.puzzle.id}
					puzzle={loadState.puzzle}
					onSolved={handleSolved}
				/>
			)}
		</section>
	);
}

function SolvedPanel({ elapsedSeconds }: { elapsedSeconds: number }) {
	return (
		<div className="border-border bg-card flex flex-col items-start gap-4 rounded-xl border p-5 sm:p-6">
			<div className="bg-success/12 text-success flex size-10 items-center justify-center rounded-full">
				<Check
					className="size-5"
					aria-hidden
				/>
			</div>
			<div>
				<h3 className="text-xl font-semibold tracking-tight sm:text-2xl">Daily puzzle solved</h3>
				<p className="text-muted-foreground mt-2 text-[15px] leading-relaxed sm:text-sm">
					You solved today's puzzle in {formatSolveTime(elapsedSeconds)}. Come back tomorrow for a
					new one.
				</p>
			</div>
			<Button
				asChild
				className="h-11 w-full text-sm sm:h-9 sm:w-auto"
			>
				<a href="#basics">Continue to lessons</a>
			</Button>
		</div>
	);
}

function LoadingCard() {
	return (
		<output
			aria-live="polite"
			className="border-border bg-card flex flex-col gap-4 rounded-xl border p-5 sm:p-6"
		>
			<span className="sr-only">Loading today's puzzle…</span>
			<div
				aria-hidden
				className="flex flex-col gap-3"
			>
				<Skeleton className="h-5 w-40" />
				<Skeleton className="h-4 w-64 max-w-full" />
				<Skeleton className="h-64 w-full max-w-[380px] rounded-lg sm:h-80" />
			</div>
		</output>
	);
}

function ErrorCard({ reason, onRetry }: { reason: DailyPuzzleFailure; onRetry: () => void }) {
	return (
		<EmptyState
			icon={RefreshCw}
			title="Today's puzzle is unavailable"
			body={reason === "network" ? NETWORK_ERROR_MESSAGE : INVALID_ERROR_MESSAGE}
			action={
				<Button
					variant="outline"
					onClick={onRetry}
					className="h-11 text-sm sm:h-9 sm:text-xs"
				>
					<RefreshCw
						className="size-4 sm:size-3.5"
						aria-hidden
					/>
					Retry
				</Button>
			}
		/>
	);
}

function PuzzlePlayer({
	puzzle,
	onSolved
}: {
	puzzle: DailyPuzzle;
	onSolved: (elapsedSeconds: number) => void;
}) {
	const [position, setPosition] = useState(puzzle.fen);
	const [moveIndex, setMoveIndex] = useState(0);
	const [selectedSquare, setSelectedSquare] = useState<Square | null>(null);
	const [feedback, setFeedback] = useState<string | null>(null);
	const [lastMove, setLastMove] = useState<DailyPuzzleLastMove | null>(puzzle.lastMove);
	const [startedAt, setStartedAt] = useState<number | null>(null);

	const awaitingReply = moveIndex % 2 === 1 && moveIndex < puzzle.solution.length;
	const solved = moveIndex >= puzzle.solution.length;
	const interactive = startedAt !== null && !awaitingReply && !solved;
	// Ignore any stale selection the moment the board stops accepting moves.
	const selected = interactive ? selectedSquare : null;
	const learnerColor = puzzle.sideToMove;

	const destinations = useMemo(() => {
		if (selected === null) return new Map<string, boolean>();
		return legalDestinations(position, selected);
	}, [position, selected]);

	const squareStyles = useMemo(() => {
		if (selected === null) return {};
		const styles: Record<string, CSSProperties> = { [selected]: SELECTED_SQUARE_STYLE };
		for (const [square, capture] of destinations) {
			styles[square] = capture ? CAPTURE_DESTINATION_STYLE : MOVE_DESTINATION_STYLE;
		}
		return styles;
	}, [destinations, selected]);

	const arrows: Arrow[] = lastMove
		? [{ startSquare: lastMove.from, endSquare: lastMove.to, color: LAST_MOVE_ARROW_COLOR }]
		: [];

	useEffect(() => {
		if (selected === null) return;
		function handleKeyDown(event: KeyboardEvent) {
			if (event.key === "Escape") setSelectedSquare(null);
		}
		window.addEventListener("keydown", handleKeyDown);
		return () => window.removeEventListener("keydown", handleKeyDown);
	}, [selected]);

	// The opponent's scripted reply lands after a short pause, never mid-drag.
	useEffect(() => {
		if (!awaitingReply) return;
		const reply = puzzle.solution[moveIndex];
		if (reply === undefined) return;
		const timer = window.setTimeout(() => {
			const outcome = applySolutionMove(position, reply);
			if (outcome === null) {
				setFeedback(ILLEGAL_MOVE_FEEDBACK);
				return;
			}
			playMoveSound(outcome.captured ? "capture" : "move");
			setPosition(outcome.fen);
			setLastMove({ from: reply.from, to: reply.to });
			const nextIndex = moveIndex + 1;
			setMoveIndex(nextIndex);
			if (nextIndex >= puzzle.solution.length && startedAt !== null) {
				onSolved(elapsedSecondsSince(startedAt));
			}
		}, AUTO_REPLY_DELAY_MS);
		return () => window.clearTimeout(timer);
	}, [awaitingReply, moveIndex, onSolved, position, puzzle.solution, startedAt]);

	/** Shared by drag and click: validate the expected move and apply it. */
	function attemptMove(from: string, to: string): boolean {
		if (!interactive) return false;
		setSelectedSquare(null);
		const expected = puzzle.solution[moveIndex];
		if (expected === undefined) return false;

		const candidates = legalCandidates(position, from, to);
		const match = candidates.find((candidate) => candidate.uci === expected.uci);
		if (match === undefined) {
			setFeedback(candidates.length === 0 ? ILLEGAL_MOVE_FEEDBACK : WRONG_MOVE_FEEDBACK);
			return false;
		}

		setFeedback(null);
		playMoveSound(match.capture ? "capture" : "move");
		setPosition(match.fen);
		setLastMove({ from: match.from, to: match.to });
		const nextIndex = moveIndex + 1;
		setMoveIndex(nextIndex);
		if (nextIndex >= puzzle.solution.length && startedAt !== null) {
			onSolved(elapsedSecondsSince(startedAt));
		}
		return true;
	}

	function handleStart() {
		setStartedAt(Date.now());
	}

	function handlePieceDrop({ sourceSquare, targetSquare }: PieceDropHandlerArgs): boolean {
		if (targetSquare === null || targetSquare === sourceSquare) return false;
		return attemptMove(sourceSquare, targetSquare);
	}

	function handleSquareClick({ piece, square }: SquareHandlerArgs) {
		if (!interactive) return;
		if (selected === square) {
			setSelectedSquare(null);
			return;
		}
		if (selected !== null && destinations.has(square)) {
			attemptMove(selected, square);
			return;
		}
		const movable = piece !== null && piece.pieceType.startsWith(learnerColor);
		setSelectedSquare(movable ? (square as Square) : null);
	}

	function canDragPiece({ piece }: PieceHandlerArgs): boolean {
		return interactive && piece.pieceType.startsWith(learnerColor);
	}

	const playsLabel = new Intl.NumberFormat(PLAY_COUNT_LOCALE).format(puzzle.plays);

	return (
		<div className="grid gap-4 sm:gap-6 md:grid-cols-[minmax(0,380px)_1fr] md:items-start">
			<div className="mx-auto w-full max-w-[380px] shadow-lg sm:mx-0">
				<Chessboard
					options={{
						position,
						boardOrientation: learnerColor === "w" ? "white" : "black",
						allowDragging: interactive,
						allowDrawingArrows: false,
						arrows,
						...BOARD_NOTATION_OPTIONS,
						showAnimations: false,
						boardStyle: { borderRadius: "0.5rem", overflow: "hidden" },
						darkSquareStyle: { backgroundColor: "var(--board-dark)" },
						lightSquareStyle: { backgroundColor: "var(--board-light)" },
						canDragPiece,
						onPieceDrop: handlePieceDrop,
						onSquareClick: handleSquareClick,
						squareStyles
					}}
				/>
			</div>

			<div className="flex flex-col gap-4">
				<div className="flex flex-wrap items-center gap-2">
					<Badge
						variant="outline"
						className="num text-sm sm:text-xs"
					>
						Rating {puzzle.rating}
					</Badge>
					<Badge
						variant="outline"
						className="num text-sm sm:text-xs"
					>
						{playsLabel} plays
					</Badge>
				</div>

				<p className="text-[15px] leading-relaxed sm:text-sm">
					You play {COLOR_LABELS[learnerColor]}. Find the best move.
				</p>

				{startedAt === null ? (
					<Button
						onClick={handleStart}
						className="h-11 w-full text-sm sm:h-9 sm:w-fit"
					>
						{START_LABEL}
					</Button>
				) : null}

				<div
					aria-live="polite"
					className="flex min-h-6 flex-col gap-1"
				>
					{feedback !== null ? (
						<p className="text-danger text-[15px] font-medium sm:text-sm">{feedback}</p>
					) : null}
				</div>
			</div>
		</div>
	);
}
