import { Chess, type Square } from "chess.js";
import { ArrowLeft, Check, Lightbulb, Volume2, VolumeX } from "lucide-react";
import {
	useCallback,
	useEffect,
	useLayoutEffect,
	useMemo,
	useRef,
	useState,
	type CSSProperties,
	type ReactNode
} from "react";
import {
	Chessboard,
	type Arrow,
	type PieceDropHandlerArgs,
	type SquareHandlerArgs
} from "react-chessboard";
import { BOARD_NOTATION_OPTIONS } from "@/components/app/board-notation";
import { EmptyState } from "@/components/app/empty-state";
import { Reveal } from "@/components/app/reveal";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { HINT_ARROW_COLOR, arrowForMove, arrowsFromPosition } from "@/lib/learn/arrows";
import {
	LESSONS,
	exerciseCount,
	exerciseNumberAt,
	isExerciseStep,
	lessonsForPiece
} from "@/lib/learn/lessons";
import { PIECE_GUIDE } from "@/lib/learn/pieces";
import { markLessonCompleted } from "@/lib/learn/progress";
import { playMoveSound, readSoundMuted, setSoundMuted } from "@/lib/learn/sound";
import { PIECES, type Lesson, type LessonStep } from "@/lib/learn/types";
import { cn } from "@/lib/utils";
import { Link } from "react-router";
import { Callout, KeyPointQuote } from "./callout";
import { STAGGER } from "./motion";
import { PieceArt } from "./piece-art";

const AUTO_REPLY_DELAY_MS = 450;
const CHIP_SETTLE_DELAY_MS = 150;
const PROMOTIONS = ["q", "r", "b", "n"] as const;
const GENERIC_WRONG_FEEDBACK = "That move does not solve this step. Try again.";
const WHITE = "w";
const BLACK = "b";
const QUIET_ARROW_COLOR = "#3b82f6";
const CAPTURE_ARROW_COLOR = "#ef4444";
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

type BoardOrientation = "white" | "black";

interface MoveCandidate {
	san: string;
	fen: string;
	capture: boolean;
}

function currentTurn(fen: string): typeof WHITE | typeof BLACK {
	return new Chess(fen).turn();
}

function orientationFor(turn: typeof WHITE | typeof BLACK): BoardOrientation {
	return turn === WHITE ? "white" : "black";
}

/** Every legal move from/to the squares describe, one per promotion choice. */
function legalMoves(fen: string, from: string, to: string): MoveCandidate[] {
	const candidates: MoveCandidate[] = [];
	const seen = new Set<string>();
	for (const promotion of PROMOTIONS) {
		const game = new Chess(fen);
		try {
			const move = game.move({ from, to, promotion });
			if (seen.has(move.san)) continue;
			seen.add(move.san);
			candidates.push({
				san: move.san,
				fen: game.fen(),
				capture: move.captured !== undefined
			});
		} catch {
			// Illegal for this promotion choice; try the next one.
		}
	}
	return candidates;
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

function acceptedTokens(move: LessonStep["line"][number]): readonly string[] {
	return typeof move === "string" ? [move] : move;
}

function nextLessonAfter(lessonId: string): Lesson | undefined {
	const index = LESSONS.findIndex((lesson) => lesson.id === lessonId);
	return index < 0 ? undefined : LESSONS[index + 1];
}

function switcherLinkClass(isActive: boolean): string {
	return cn(
		"focus-ring inline-flex min-h-11 shrink-0 items-center justify-center whitespace-nowrap rounded-md border px-3.5 py-2 text-sm font-medium transition-colors sm:min-h-0 sm:px-2.5 sm:py-1 sm:text-xs",
		isActive
			? "border-primary bg-primary text-primary-foreground"
			: "border-border text-muted-foreground hover:bg-muted hover:text-foreground"
	);
}

// Mobile gets one horizontally scrollable line edge to edge; desktop keeps the wrapped row.
const CHIP_ROW_CLASS =
	"no-scrollbar -mx-4 -my-1.5 flex flex-nowrap items-center gap-1.5 overflow-x-auto px-4 py-1.5 sm:mx-0 sm:my-0 sm:flex-wrap sm:overflow-x-visible sm:px-0 sm:py-0";

const PRIMARY_ACTION_CLASS = "h-12 w-full text-base sm:h-9 sm:w-auto sm:text-sm";

function StepReveal({ children }: { children: ReactNode }) {
	const [visible, setVisible] = useState(() => typeof requestAnimationFrame === "undefined");

	useEffect(() => {
		if (typeof requestAnimationFrame === "undefined") return;
		const frame = requestAnimationFrame(() => setVisible(true));
		return () => cancelAnimationFrame(frame);
	}, []);

	return (
		<div
			className="reveal"
			data-visible={visible}
		>
			{children}
		</div>
	);
}

function CompletionPanel({ lesson, nextLesson }: { lesson: Lesson; nextLesson?: Lesson }) {
	const finalStep = lesson.steps[lesson.steps.length - 1];

	return (
		<div className="border-border bg-card flex flex-col items-start gap-4 rounded-xl border p-5 sm:p-6">
			<div className="bg-success/12 text-success flex size-10 items-center justify-center rounded-full">
				<Check
					className="size-5"
					aria-hidden
				/>
			</div>
			<div>
				<h2 className="text-2xl font-semibold tracking-tight">Lesson complete</h2>
				<p className="text-muted-foreground mt-2 text-[15px] leading-relaxed sm:text-sm">
					{finalStep?.success ?? lesson.summary}
				</p>
			</div>
			<div className="flex w-full flex-col gap-2 sm:w-auto sm:flex-row sm:flex-wrap">
				{nextLesson ? (
					<Button
						asChild
						className={PRIMARY_ACTION_CLASS}
					>
						<Link to={`/learn/${nextLesson.id}`}>Next lesson: {nextLesson.title}</Link>
					</Button>
				) : null}
				<Button
					variant="outline"
					asChild
					className={PRIMARY_ACTION_CLASS}
				>
					<Link to="/learn">Back to lessons</Link>
				</Button>
			</div>
		</div>
	);
}

interface StepViewProps {
	lessonId: string;
	step: LessonStep;
	stepNumber: number | null;
	stepCount: number;
	isLastStep: boolean;
	onAdvance: () => void;
	onFinish: () => void;
}

function StepView({
	lessonId,
	step,
	stepNumber,
	stepCount,
	isLastStep,
	onAdvance,
	onFinish
}: StepViewProps) {
	const isSlide = !isExerciseStep(step);
	const [position, setPosition] = useState(step.fen);
	const [lineIndex, setLineIndex] = useState(0);
	const [solved, setSolved] = useState(false);
	const [feedback, setFeedback] = useState<string | null>(null);
	const [attempts, setAttempts] = useState(0);
	const [hintsShown, setHintsShown] = useState(0);
	const [hintArrowShown, setHintArrowShown] = useState(false);
	const [selectedSquare, setSelectedSquare] = useState<Square | null>(null);

	const awaitingReply = !isSlide && !solved && lineIndex % 2 === 1 && lineIndex < step.line.length;
	const interactive = !isSlide && !solved && !awaitingReply;
	const turn = currentTurn(position);
	// The learner sits on the side to move at the step's start; keep the board
	// there while the opponent's reply flips the live turn for a moment.
	const learnerTurn = currentTurn(step.fen);
	// Ignore any stale selection the moment the board stops accepting moves.
	const selected = interactive ? selectedSquare : null;

	const diagramArrows = useMemo<Arrow[]>(() => {
		if (!step.movesFrom) return [];
		return arrowsFromPosition(step.fen, step.movesFrom).map((arrow) => ({
			startSquare: arrow.from,
			endSquare: arrow.to,
			color: arrow.capture ? CAPTURE_ARROW_COLOR : QUIET_ARROW_COLOR
		}));
	}, [step.fen, step.movesFrom]);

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

	useEffect(() => {
		if (selected === null) return;
		function handleKeyDown(event: KeyboardEvent) {
			if (event.key === "Escape") setSelectedSquare(null);
		}
		window.addEventListener("keydown", handleKeyDown);
		return () => window.removeEventListener("keydown", handleKeyDown);
	}, [selected]);

	useEffect(() => {
		if (!awaitingReply) return;
		const reply = step.line[lineIndex];
		if (reply === undefined) return;
		const san = typeof reply === "string" ? reply : reply[0];
		if (san === undefined) return;

		const timer = window.setTimeout(() => {
			const game = new Chess(position);
			try {
				const replyMove = game.move(san);
				playMoveSound(replyMove.captured !== undefined ? "capture" : "move");
			} catch {
				return;
			}
			const nextIndex = lineIndex + 1;
			setPosition(game.fen());
			setLineIndex(nextIndex);
			if (nextIndex >= step.line.length) {
				setSolved(true);
				if (isLastStep) markLessonCompleted(lessonId);
			}
		}, AUTO_REPLY_DELAY_MS);

		return () => window.clearTimeout(timer);
	}, [awaitingReply, isLastStep, lessonId, lineIndex, position, step.line]);

	/** Shared by drag and click: validate against the lesson line and apply. */
	function attemptMove(from: string, to: string): boolean {
		if (!interactive) return false;
		setSelectedSquare(null);
		const accepted = step.line[lineIndex];
		if (accepted === undefined) return false;

		const tokens = acceptedTokens(accepted);
		const candidates = legalMoves(position, from, to);
		const match = candidates.find((candidate) => tokens.includes(candidate.san));

		if (match === undefined) {
			setAttempts((count) => count + 1);
			const wrongSan = candidates.find(
				(candidate) => step.wrong?.[candidate.san] !== undefined
			)?.san;
			const message =
				(wrongSan === undefined ? undefined : step.wrong?.[wrongSan]) ?? GENERIC_WRONG_FEEDBACK;
			setFeedback(message);
			return false;
		}

		setFeedback(null);
		playMoveSound(match.capture ? "capture" : "move");
		setHintArrowShown(false);
		const nextIndex = lineIndex + 1;
		setPosition(match.fen);
		setLineIndex(nextIndex);
		if (nextIndex >= step.line.length) {
			setSolved(true);
			if (isLastStep) markLessonCompleted(lessonId);
		}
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
		const movable = piece !== null && piece.pieceType.startsWith(turn);
		setSelectedSquare(movable ? (square as Square) : null);
	}

	const hints = step.hints ?? [];
	const visibleHints = hints.slice(0, hintsShown);
	const pendingMove = step.line[lineIndex];
	const hintArrow =
		!isSlide && interactive && pendingMove !== undefined
			? arrowForMove(position, pendingMove)
			: null;
	const arrowPending = hintArrow !== null && !hintArrowShown;
	const hasMoreHints = hintsShown < hints.length;
	const showHintButton = interactive && (arrowPending || hasMoreHints);
	const showHintsPanel = !isSlide && !solved && (visibleHints.length > 0 || showHintButton);
	const boardArrows: Arrow[] = [
		...diagramArrows,
		...(hintArrowShown && hintArrow
			? [{ startSquare: hintArrow.from, endSquare: hintArrow.to, color: HINT_ARROW_COLOR }]
			: [])
	];

	function handleShowHint() {
		if (hintArrow !== null) setHintArrowShown(true);
		if (hasMoreHints) setHintsShown((count) => count + 1);
	}

	function handleAction() {
		if (isLastStep) onFinish();
		else onAdvance();
	}

	return (
		<div className="grid gap-4 sm:gap-6 md:grid-cols-[minmax(0,380px)_1fr] md:items-start">
			<div className="mx-auto w-full max-w-[380px] shadow-lg sm:mx-0">
				<Chessboard
					options={{
						position,
						boardOrientation: orientationFor(learnerTurn),
						allowDragging: interactive,
						allowDrawingArrows: false,
						arrows: boardArrows,
						...BOARD_NOTATION_OPTIONS,
						showAnimations: false,
						boardStyle: { borderRadius: "0.5rem", overflow: "hidden" },
						darkSquareStyle: { backgroundColor: "var(--board-dark)" },
						lightSquareStyle: { backgroundColor: "var(--board-light)" },
						canDragPiece: ({ piece }) => interactive && piece.pieceType.startsWith(turn),
						onPieceDrop: handlePieceDrop,
						onSquareClick: handleSquareClick,
						squareStyles
					}}
				/>
			</div>

			<div className="flex flex-col gap-4">
				{!isSlide && stepNumber !== null ? (
					<div className="flex flex-col gap-1.5">
						<p className="text-muted-foreground num text-xs sm:text-[11px]">
							Step {stepNumber} of {stepCount}
						</p>
						<div
							aria-hidden
							className="bg-muted h-1.5 w-full overflow-hidden rounded-full sm:h-1"
						>
							<div
								className="bg-primary h-full rounded-full transition-[width] duration-300"
								style={{ width: `${(stepNumber / stepCount) * 100}%` }}
							/>
						</div>
					</div>
				) : null}

				<p className="text-[15px] leading-relaxed sm:text-sm">{step.prompt}</p>

				{isSlide ? <KeyPointQuote>{step.success}</KeyPointQuote> : null}

				{showHintsPanel ? (
					<div className="flex flex-col gap-2">
						{visibleHints.map((hint, index) => (
							<Callout
								key={hint}
								label={hints.length === 1 ? "Hint" : `Hint ${index + 1}`}
							>
								{hint}
							</Callout>
						))}
						{showHintButton ? (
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
								{hintsShown === 0 ? "Show hint" : "Show another hint"}
							</Button>
						) : null}
					</div>
				) : null}

				{!isSlide ? (
					<div
						aria-live="polite"
						className="flex min-h-6 flex-col gap-1"
					>
						{solved ? (
							<p className="text-success text-[15px] font-medium sm:text-sm">{step.success}</p>
						) : null}
						{!solved && feedback !== null ? (
							<p className="text-danger text-[15px] font-medium sm:text-sm">{feedback}</p>
						) : null}
						{!solved && attempts > 0 ? (
							<p className="text-muted-foreground num text-xs sm:text-[11px]">
								Attempts: {attempts}
							</p>
						) : null}
					</div>
				) : null}

				{isSlide || solved ? (
					<div className="flex flex-col gap-2 sm:flex-row sm:flex-wrap">
						<Button
							className={PRIMARY_ACTION_CLASS}
							onClick={handleAction}
						>
							{isSlide ? "Continue" : isLastStep ? "Finish lesson" : "Next step"}
						</Button>
					</div>
				) : null}
			</div>
		</div>
	);
}

function LessonHeader({
	lesson,
	muted,
	onToggleSound
}: {
	lesson: Lesson;
	muted: boolean;
	onToggleSound: () => void;
}) {
	const guide = lesson.piece ? PIECE_GUIDE.find((entry) => entry.kind === lesson.piece) : undefined;
	const pieceLessons = lesson.piece ? lessonsForPiece(lesson.piece) : [];
	const pieceNavRef = useRef<HTMLElement>(null);
	const lessonsNavRef = useRef<HTMLElement>(null);

	useLayoutEffect(() => {
		function centerActiveChip() {
			for (const row of [pieceNavRef.current, lessonsNavRef.current]) {
				if (!row || row.scrollWidth <= row.clientWidth) continue;
				const chip = row.querySelector<HTMLElement>('[aria-current="page"]');
				if (!chip) continue;
				const rowRect = row.getBoundingClientRect();
				const chipRect = chip.getBoundingClientRect();
				const delta = chipRect.left - rowRect.left;
				row.scrollLeft += delta - (row.clientWidth - chipRect.width) / 2;
			}
		}

		let frame: number | null = null;
		function scheduleCenter() {
			if (typeof requestAnimationFrame === "undefined" || frame !== null) return;
			frame = requestAnimationFrame(() => {
				frame = null;
				centerActiveChip();
			});
		}

		let cancelled = false;
		// Run before paint so the active chip is never shown clipped; layout can
		// settle later (fonts, viewport, wrap-to-scroll switch), so re-run on
		// every signal that can change the row's geometry.
		centerActiveChip();
		scheduleCenter();

		let observer: ResizeObserver | undefined;
		if (typeof ResizeObserver !== "undefined") {
			observer = new ResizeObserver(scheduleCenter);
			for (const row of [pieceNavRef.current, lessonsNavRef.current]) {
				if (row) observer.observe(row);
			}
		}
		window.addEventListener("resize", scheduleCenter);
		if (typeof document !== "undefined") {
			void document.fonts?.ready.then(() => {
				if (!cancelled) scheduleCenter();
			});
		}
		const settleTimer = window.setTimeout(scheduleCenter, CHIP_SETTLE_DELAY_MS);

		return () => {
			cancelled = true;
			if (frame !== null) cancelAnimationFrame(frame);
			window.clearTimeout(settleTimer);
			observer?.disconnect();
			window.removeEventListener("resize", scheduleCenter);
		};
	}, [lesson.id, lesson.piece]);

	return (
		<div className="flex flex-col gap-3">
			<div className="flex items-center justify-between gap-3">
				<Link
					to="/learn"
					className="focus-ring text-muted-foreground hover:text-foreground -mx-2 inline-flex min-h-11 w-fit items-center gap-1.5 rounded-md px-2 text-sm font-medium transition-colors sm:mx-0 sm:min-h-0 sm:px-0 sm:text-xs"
				>
					<ArrowLeft
						className="size-4 sm:size-3.5"
						aria-hidden
					/>
					Back to lessons
				</Link>
				<Button
					variant="ghost"
					size="icon-sm"
					className="size-11 sm:size-8"
					onClick={onToggleSound}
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

			{lesson.piece && guide ? (
				<div className="flex flex-col gap-3">
					<div className="flex items-center gap-3">
						<PieceArt
							kind={lesson.piece}
							className="size-11"
						/>
						<div className="flex min-w-0 flex-1 flex-wrap items-center gap-x-2 gap-y-1">
							<h1 className="min-w-0 text-2xl font-semibold tracking-tight sm:text-3xl">
								{lesson.title}
							</h1>
							<Badge className="text-xs sm:text-[11px]">{guide.valueLabel}</Badge>
						</div>
					</div>
					<p className="text-muted-foreground text-[15px] leading-relaxed sm:text-sm">
						{lesson.summary}
					</p>
					<div className="grid gap-3 sm:grid-cols-2">
						<Reveal className="h-full">
							<Card className="h-full gap-2 py-3 sm:py-4">
								<CardHeader className="px-3 sm:px-4">
									<CardTitle>How it moves</CardTitle>
								</CardHeader>
								<CardContent className="px-3 sm:px-4">
									<p className="text-muted-foreground text-sm leading-relaxed sm:text-xs">
										{guide.moves}
									</p>
								</CardContent>
							</Card>
						</Reveal>
						<Reveal
							className="h-full"
							delay={STAGGER[1]}
						>
							<Card className="h-full gap-2 py-3 sm:py-4">
								<CardHeader className="px-3 sm:px-4">
									<CardTitle>How it captures</CardTitle>
								</CardHeader>
								<CardContent className="px-3 sm:px-4">
									<p className="text-muted-foreground text-sm leading-relaxed sm:text-xs">
										{guide.captures}
									</p>
								</CardContent>
							</Card>
						</Reveal>
					</div>
					<div className="flex flex-col gap-2">
						<nav
							ref={pieceNavRef}
							aria-label="Pieces"
							className={CHIP_ROW_CLASS}
						>
							{PIECES.map((piece) => {
								const firstLesson = lessonsForPiece(piece)[0];
								if (!firstLesson) return null;
								const name = PIECE_GUIDE.find((entry) => entry.kind === piece)?.name ?? piece;
								const isActive = piece === lesson.piece;
								return (
									<Link
										key={piece}
										to={`/learn/${firstLesson.id}`}
										aria-current={isActive ? "page" : undefined}
										className={switcherLinkClass(isActive)}
									>
										{name}
									</Link>
								);
							})}
							<Link
								to="/learn/pieces"
								className={switcherLinkClass(false)}
							>
								Meet the pieces
							</Link>
						</nav>
						{pieceLessons.length > 1 ? (
							<nav
								ref={lessonsNavRef}
								aria-label={`${guide.name} lessons`}
								className={CHIP_ROW_CLASS}
							>
								{pieceLessons.map((entry) => {
									const isActive = entry.id === lesson.id;
									return (
										<Link
											key={entry.id}
											to={`/learn/${entry.id}`}
											aria-current={isActive ? "page" : undefined}
											className={switcherLinkClass(isActive)}
										>
											{entry.title}
										</Link>
									);
								})}
							</nav>
						) : null}
					</div>
				</div>
			) : (
				<div className="flex flex-col gap-2">
					<h1 className="text-2xl font-semibold tracking-tight sm:text-3xl">{lesson.title}</h1>
					<p className="text-muted-foreground text-[15px] leading-relaxed sm:text-sm">
						{lesson.summary}
					</p>
				</div>
			)}
		</div>
	);
}

export function LessonPlayer({ lesson }: { lesson: Lesson }) {
	const [stepIndex, setStepIndex] = useState(0);
	const [finished, setFinished] = useState(false);
	const [muted, setMuted] = useState(() => readSoundMuted());
	const advance = useCallback(() => setStepIndex((index) => index + 1), []);
	const finish = useCallback(() => {
		markLessonCompleted(lesson.id);
		setFinished(true);
	}, [lesson.id]);

	function toggleSound() {
		const next = !muted;
		setSoundMuted(next);
		setMuted(next);
	}

	const step = lesson.steps[stepIndex];

	if (lesson.steps.length === 0 || step === undefined) {
		return (
			<EmptyState
				icon={Lightbulb}
				title="This lesson has no steps yet"
				body="Check back soon, or pick another lesson from the list."
				action={
					<Button
						size="sm"
						asChild
					>
						<Link to="/learn">Back to lessons</Link>
					</Button>
				}
			/>
		);
	}

	return (
		<div className="flex flex-col gap-6">
			<Reveal>
				<LessonHeader
					lesson={lesson}
					muted={muted}
					onToggleSound={toggleSound}
				/>
			</Reveal>

			{finished ? (
				<CompletionPanel
					lesson={lesson}
					nextLesson={nextLessonAfter(lesson.id)}
				/>
			) : (
				<StepReveal key={stepIndex}>
					<StepView
						key={stepIndex}
						lessonId={lesson.id}
						step={step}
						stepNumber={exerciseNumberAt(lesson, stepIndex)}
						stepCount={exerciseCount(lesson)}
						isLastStep={stepIndex === lesson.steps.length - 1}
						onAdvance={advance}
						onFinish={finish}
					/>
				</StepReveal>
			)}
		</div>
	);
}
