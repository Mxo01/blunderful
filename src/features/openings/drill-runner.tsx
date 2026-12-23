import { Chess, type Square } from "chess.js";
import { Check, Lightbulb, Volume2, VolumeX } from "lucide-react";
import { useEffect, useMemo, useState, type CSSProperties } from "react";
import { Link } from "react-router";
import type {
	Arrow,
	PieceDropHandlerArgs,
	PieceHandlerArgs,
	SquareHandlerArgs
} from "react-chessboard";
import { EmptyState } from "@/components/app/empty-state";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { arrowForMove } from "@/lib/learn/arrows";
import { playMoveSound, readSoundMuted, setSoundMuted } from "@/lib/learn/sound";
import {
	buildOpeningSteps,
	expectedMove,
	isLearnerTurn,
	positionEpd
} from "@/lib/openings/context";
import type { Opening, OpeningSide } from "@/lib/openings/types";
import { cn } from "@/lib/utils";
import { OpeningBoard } from "./board";
import { HintCallout } from "./callout";

const START_FEN = "rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1";
const AUTO_REPLY_DELAY_MS = 450;
const PROMOTIONS = ["q", "r", "b", "n"] as const;
const HINT_ARROW_COLOR = "#22c55e";
const CORRECT_FEEDBACK = "Correct move.";
const WRONG_FEEDBACK = "That is not the theory move. Try again.";
const ILLEGAL_FEEDBACK = "That move is not legal. Try again.";
const SIDE_LABELS: Readonly<Record<OpeningSide, string>> = { white: "White", black: "Black" };
const SIDE_COLOR: Readonly<Record<OpeningSide, "w" | "b">> = { white: "w", black: "b" };
const SIDE_OPTIONS: readonly OpeningSide[] = ["white", "black"];
// Lichess-style click-to-move markers: dark translucent dot on empty squares,
// ring around capturable pieces; readable over both square colours and themes.
const MOVE_MARKER_COLOR = "rgba(0, 0, 0, 0.3)";
const SELECTED_SQUARE_STYLE: CSSProperties = {
	backgroundColor: "var(--board-highlight)"
};
const MOVE_DESTINATION_STYLE: CSSProperties = {
	backgroundImage: `radial-gradient(circle, ${MOVE_MARKER_COLOR} 0%, ${MOVE_MARKER_COLOR} 22%, transparent 23%)`
};
const CAPTURE_DESTINATION_STYLE: CSSProperties = {
	backgroundImage: `radial-gradient(circle, transparent 0%, transparent 68%, ${MOVE_MARKER_COLOR} 69%, ${MOVE_MARKER_COLOR} 80%, transparent 81%)`
};

type MoveOutcome =
	| { status: "correct"; fen: string; captured: boolean }
	| { status: "wrong" }
	| { status: "illegal" };

interface Feedback {
	kind: "success" | "error";
	text: string;
}

/** Replays a learner drop as SAN, trying every promotion choice. */
function tryLearnerMove(
	position: string,
	from: string,
	to: string,
	expectedSan: string
): MoveOutcome {
	let legal = false;
	for (const promotion of PROMOTIONS) {
		const game = new Chess(position);
		try {
			const move = game.move({ from, to, promotion });
			legal = true;
			if (move.san === expectedSan) {
				return { status: "correct", fen: game.fen(), captured: move.captured !== undefined };
			}
		} catch {
			// That promotion is illegal for this move; try the next one.
		}
	}
	return legal ? { status: "wrong" } : { status: "illegal" };
}

/** Legal destinations for the piece on `from`, flagged when the move captures. */
function legalDestinations(fen: string, from: Square): Map<string, boolean> {
	const destinations = new Map<string, boolean>();
	const moves = new Chess(fen).moves({ square: from, verbose: true });
	for (const move of moves) {
		const capture = move.captured !== undefined;
		destinations.set(move.to, (destinations.get(move.to) ?? false) || capture);
	}
	return destinations;
}

interface DrillRunnerProps {
	opening: Opening;
	openings: readonly Opening[];
	side: OpeningSide;
	onSideChange: (side: OpeningSide) => void;
	onNextOpening: () => void;
	onDrillAgain: () => void;
}

export function DrillRunner({
	opening,
	openings,
	side,
	onSideChange,
	onNextOpening,
	onDrillAgain
}: DrillRunnerProps) {
	const steps = useMemo(() => buildOpeningSteps(opening), [opening]);
	const [position, setPosition] = useState(START_FEN);
	const [lineIndex, setLineIndex] = useState(0);
	const [solved, setSolved] = useState(false);
	const [attempts, setAttempts] = useState(0);
	const [hintVisible, setHintVisible] = useState(false);
	const [feedback, setFeedback] = useState<Feedback | null>(null);
	const [selectedSquare, setSelectedSquare] = useState<Square | null>(null);
	const [muted, setMuted] = useState(readSoundMuted);

	const pendingMove = expectedMove(steps, lineIndex);
	const learnerTurnNow = isLearnerTurn(side, lineIndex);
	const learnerMove = learnerTurnNow ? pendingMove : undefined;
	const opponentReply = learnerTurnNow ? undefined : pendingMove;
	const interactive = learnerMove !== undefined;
	// Ignore any stale selection the moment the board stops accepting moves.
	const selected = interactive ? selectedSquare : null;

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

	const currentEpd = positionEpd(position);
	const transposition = useMemo(
		() => openings.find((candidate) => candidate.id !== opening.id && candidate.epd === currentEpd),
		[openings, opening.id, currentEpd]
	);

	const hintArrow =
		hintVisible && learnerMove !== undefined ? arrowForMove(position, learnerMove) : null;
	const arrows: Arrow[] = hintArrow
		? [{ startSquare: hintArrow.from, endSquare: hintArrow.to, color: HINT_ARROW_COLOR }]
		: [];

	// The opponent's scripted reply lands after a short pause, never mid-drag.
	useEffect(() => {
		if (opponentReply === undefined) return;
		const timer = window.setTimeout(() => {
			const game = new Chess(position);
			const move = game.move(opponentReply);
			playMoveSound(move.captured !== undefined ? "capture" : "move");
			setPosition(game.fen());
			const nextIndex = lineIndex + 1;
			setLineIndex(nextIndex);
			if (nextIndex >= steps.length) setSolved(true);
		}, AUTO_REPLY_DELAY_MS);
		return () => window.clearTimeout(timer);
	}, [opponentReply, position, lineIndex, steps.length]);

	useEffect(() => {
		if (selected === null) return;
		function handleKeyDown(event: KeyboardEvent) {
			if (event.key === "Escape") setSelectedSquare(null);
		}
		window.addEventListener("keydown", handleKeyDown);
		return () => window.removeEventListener("keydown", handleKeyDown);
	}, [selected]);

	if (steps.length === 0) {
		return (
			<EmptyState
				icon={Lightbulb}
				title="No moves to drill"
				body="This opening has no line to practise yet."
				action={
					<Button
						asChild
						className="h-11 text-sm sm:h-9"
					>
						<Link to="/learn/openings">Browse openings</Link>
					</Button>
				}
			/>
		);
	}

	const currentMove = Math.min(lineIndex + 1, steps.length);
	const progressPercent = (lineIndex / steps.length) * 100;

	/** Shared by drag and click: validate the theory move and apply it. */
	function attemptMove(from: string, to: string): boolean {
		if (learnerMove === undefined) return false;
		setSelectedSquare(null);
		const outcome = tryLearnerMove(position, from, to, learnerMove);
		if (outcome.status !== "correct") {
			setAttempts((count) => count + 1);
			setFeedback({
				kind: "error",
				text: outcome.status === "illegal" ? ILLEGAL_FEEDBACK : WRONG_FEEDBACK
			});
			return false;
		}
		playMoveSound(outcome.captured ? "capture" : "move");
		setFeedback({ kind: "success", text: CORRECT_FEEDBACK });
		setHintVisible(false);
		setPosition(outcome.fen);
		const nextIndex = lineIndex + 1;
		setLineIndex(nextIndex);
		if (nextIndex >= steps.length) setSolved(true);
		return true;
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
		const movable = piece !== null && piece.pieceType.startsWith(SIDE_COLOR[side]);
		setSelectedSquare(movable ? (square as Square) : null);
	}

	function canDragPiece({ piece }: PieceHandlerArgs): boolean {
		return interactive && piece.pieceType.startsWith(SIDE_COLOR[side]);
	}

	function handleShowHint() {
		setHintVisible(true);
		setFeedback(null);
	}

	function toggleSound() {
		const next = !muted;
		setSoundMuted(next);
		setMuted(next);
	}

	return (
		<div className="flex flex-col gap-6">
			<div className="flex flex-col gap-3">
				<div className="flex items-start justify-between gap-3">
					<div className="flex min-w-0 flex-wrap items-center gap-2">
						<h1 className="min-w-0 text-2xl font-semibold tracking-tight sm:text-3xl">
							{opening.name}
						</h1>
						<Badge
							variant="outline"
							className="num text-sm sm:text-xs"
						>
							{opening.eco}
						</Badge>
					</div>
					<Button
						variant="ghost"
						size="icon-sm"
						className="size-11 shrink-0 sm:size-8"
						onClick={toggleSound}
						aria-label={muted ? "Unmute sounds" : "Mute sounds"}
						aria-pressed={muted}
					>
						{muted ? (
							<VolumeX
								className="size-5 sm:size-4"
								aria-hidden
							/>
						) : (
							<Volume2
								className="size-5 sm:size-4"
								aria-hidden
							/>
						)}
					</Button>
				</div>

				<div className="flex flex-wrap items-center justify-between gap-3">
					<fieldset className="m-0 flex min-w-0 items-center gap-1.5 border-0 p-0">
						<legend className="sr-only">Play as</legend>
						{SIDE_OPTIONS.map((option) => {
							const active = option === side;
							return (
								<button
									key={option}
									type="button"
									aria-pressed={active}
									onClick={() => onSideChange(option)}
									className={cn(
										"focus-ring inline-flex min-h-11 items-center justify-center rounded-md border px-4 text-sm font-medium transition-colors sm:min-h-8 sm:px-3 sm:text-xs",
										active
											? "border-primary bg-primary text-primary-foreground"
											: "border-border text-muted-foreground hover:bg-muted hover:text-foreground"
									)}
								>
									{SIDE_LABELS[option]}
								</button>
							);
						})}
					</fieldset>
					<p className="text-muted-foreground num text-sm sm:text-xs">
						Playing as {SIDE_LABELS[side]}
					</p>
				</div>

				<div className="flex flex-col gap-1.5">
					<p className="text-muted-foreground num text-sm sm:text-xs">
						Move {currentMove} of {steps.length}
					</p>
					<div
						aria-hidden
						className="bg-muted h-1.5 w-full overflow-hidden rounded-full sm:h-1"
					>
						<div
							className="bg-primary h-full rounded-full transition-[width] duration-300"
							style={{ width: `${progressPercent}%` }}
						/>
					</div>
				</div>
			</div>

			{solved ? (
				<DrillCompletionPanel
					opening={opening}
					side={side}
					onNextOpening={onNextOpening}
					onDrillAgain={onDrillAgain}
				/>
			) : (
				<div className="grid gap-4 sm:gap-6 md:grid-cols-[minmax(0,380px)_1fr] md:items-start">
					<OpeningBoard
						position={position}
						orientation={side}
						arrows={arrows}
						interactive={interactive}
						canDragPiece={canDragPiece}
						onPieceDrop={handlePieceDrop}
						onSquareClick={handleSquareClick}
						squareStyles={squareStyles}
						className="mx-auto w-full max-w-[380px] shadow-lg sm:mx-0"
					/>

					<div className="flex flex-col gap-4">
						<div
							aria-live="polite"
							className="flex min-h-6 flex-col gap-1"
						>
							{feedback ? (
								<p
									className={cn(
										"text-[15px] font-medium sm:text-sm",
										feedback.kind === "success" ? "text-success" : "text-danger"
									)}
								>
									{feedback.text}
								</p>
							) : null}
							{attempts > 0 ? (
								<p className="text-muted-foreground num text-sm sm:text-xs">Attempts: {attempts}</p>
							) : null}
						</div>

						{hintVisible && learnerMove !== undefined ? (
							<HintCallout>The theory move is {learnerMove}.</HintCallout>
						) : null}

						{learnerMove !== undefined && !hintVisible ? (
							<Button
								variant="outline"
								size="sm"
								className="h-11 w-full text-sm sm:h-8 sm:w-fit sm:text-xs"
								onClick={handleShowHint}
							>
								<Lightbulb
									className="size-4 sm:size-3.5"
									aria-hidden
								/>
								Show hint
							</Button>
						) : null}

						{transposition ? (
							<div className="border-border bg-muted/40 flex flex-col gap-1 rounded-lg border p-3">
								<p className="text-muted-foreground text-xs font-semibold tracking-[0.14em] uppercase sm:text-[11px]">
									Transposition
								</p>
								<p className="text-[15px] leading-relaxed sm:text-sm">
									This position matches{" "}
									<Link
										to={`/learn/openings/${transposition.id}`}
										className="focus-ring rounded-sm font-medium underline underline-offset-4"
									>
										{transposition.name}
									</Link>
									.
								</p>
							</div>
						) : null}
					</div>
				</div>
			)}
		</div>
	);
}

function DrillCompletionPanel({
	opening,
	side,
	onNextOpening,
	onDrillAgain
}: {
	opening: Opening;
	side: OpeningSide;
	onNextOpening: () => void;
	onDrillAgain: () => void;
}) {
	return (
		<div className="border-border bg-card flex flex-col items-start gap-4 rounded-xl border p-5 sm:p-6">
			<div className="bg-success/12 text-success flex size-10 items-center justify-center rounded-full">
				<Check
					className="size-5"
					aria-hidden
				/>
			</div>
			<div>
				<h2 className="text-2xl font-semibold tracking-tight">Drill complete</h2>
				<p className="text-muted-foreground mt-2 text-[15px] leading-relaxed sm:text-sm">
					You reached the end of {opening.name} as {SIDE_LABELS[side]}. Try the next opening or run
					this line again.
				</p>
			</div>
			<div className="flex w-full flex-col gap-2 sm:w-auto sm:flex-row sm:flex-wrap">
				<Button
					onClick={onNextOpening}
					className="h-12 w-full text-base sm:h-9 sm:w-auto sm:text-sm"
				>
					Next opening
				</Button>
				<Button
					variant="outline"
					onClick={onDrillAgain}
					className="h-11 w-full text-sm sm:h-9 sm:w-auto"
				>
					Drill again
				</Button>
				<Button
					variant="outline"
					asChild
					className="h-11 w-full text-sm sm:h-9 sm:w-auto"
				>
					<Link to="/learn/openings">Browse openings</Link>
				</Button>
			</div>
		</div>
	);
}
