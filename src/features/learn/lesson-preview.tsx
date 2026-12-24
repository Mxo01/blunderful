import { Chessboard, type Arrow } from "react-chessboard";
import { HINT_ARROW_COLOR, arrowForMove, arrowsFromPosition } from "@/lib/learn/arrows";
import { isExerciseStep } from "@/lib/learn/lessons";
import { ENDGAME_PREVIEWS } from "@/lib/learn/content/strategy-endgames";
import { EXTRA_PREVIEWS } from "@/lib/learn/content/strategy-extras";
import { TACTIC_PREVIEWS } from "@/lib/learn/content/strategy-tactics";
import type { Lesson, LessonMove, LessonStep, LessonTrack } from "@/lib/learn/types";

const QUIET_ARROW_COLOR = "#3b82f6";
const CAPTURE_ARROW_COLOR = "#ef4444";
const STRATEGIES_TRACK: LessonTrack = "strategies";

type BoardOrientation = "white" | "black";

interface PreviewExample {
	fen: string;
	move: LessonMove;
	orientation?: BoardOrientation;
}

// Curated positions keep every piece in ranks 1-4, clear of the card header.
export const PREVIEW_EXAMPLES: Readonly<Record<string, PreviewExample>> = {
	capturing: { fen: "8/8/8/8/3q4/5k2/3R4/2K5 w - - 0 1", move: "Rxd4" },
	castling: { fen: "8/8/8/8/8/3k4/8/4K2R w K - 0 1", move: "O-O" },
	"en-passant-promotion": {
		fen: "8/8/8/8/3k4/8/2K1p3/8 b - - 0 1",
		move: "e1=Q",
		orientation: "white"
	},
	"check-checkmate-stalemate": { fen: "8/8/8/8/8/5K2/3Q4/6k1 w - - 0 1", move: "Qg2#" },
	"back-rank-mate": { fen: "8/8/8/8/8/3R1K2/6pp/6k1 w - - 0 1", move: "Rd1#" },
	"strategy-fork": { fen: "8/8/8/8/8/2k3r1/8/2N1K3 w - - 0 1", move: "Ne2+" },
	"strategy-pin": { fen: "8/8/8/8/8/4k3/3n4/2B1K3 w - - 0 1", move: "Bxd2+" },
	"strategy-skewer": { fen: "8/8/8/8/3r4/2k5/K7/2B5 w - - 0 1", move: "Bb2+" },
	"strategy-discovered-attack": { fen: "8/8/8/8/4k3/8/4N3/3KR3 w - - 0 1", move: "Ng3+" },
	...ENDGAME_PREVIEWS,
	...TACTIC_PREVIEWS,
	...EXTRA_PREVIEWS
};

function boardOrientation(fen: string): BoardOrientation {
	return fen.split(" ")[1] === "b" ? "black" : "white";
}

function hintArrow(fen: string, move: LessonMove): Arrow | null {
	const arrow = arrowForMove(fen, move);
	return arrow ? { startSquare: arrow.from, endSquare: arrow.to, color: HINT_ARROW_COLOR } : null;
}

function solutionArrow(step: LessonStep): Arrow | null {
	const [move] = step.line;
	return move === undefined ? null : hintArrow(step.fen, move);
}

function hasSingleMoveSolution(step: LessonStep): boolean {
	return step.line.length === 1 && solutionArrow(step) !== null;
}

/** Strategies build from the starting position, so their card shows a single-move exercise instead. */
export function previewStep(lesson: Lesson): LessonStep | undefined {
	if (lesson.track === STRATEGIES_TRACK) {
		return (
			lesson.steps.find((step) => isExerciseStep(step) && hasSingleMoveSolution(step)) ??
			lesson.steps.find(isExerciseStep) ??
			lesson.steps[0]
		);
	}
	return lesson.steps[0];
}

function previewArrows(lesson: Lesson, step: LessonStep): Arrow[] {
	const arrows: Arrow[] = step.movesFrom
		? arrowsFromPosition(step.fen, step.movesFrom).map((arrow) => ({
				startSquare: arrow.from,
				endSquare: arrow.to,
				color: arrow.capture ? CAPTURE_ARROW_COLOR : QUIET_ARROW_COLOR
			}))
		: [];
	if (lesson.track === STRATEGIES_TRACK) {
		const solution = solutionArrow(step);
		const duplicate =
			solution !== null &&
			arrows.some(
				(arrow) =>
					arrow.startSquare === solution.startSquare && arrow.endSquare === solution.endSquare
			);
		if (solution && !duplicate) arrows.push(solution);
	}
	return arrows;
}

interface ResolvedPreview {
	fen: string;
	orientation: BoardOrientation;
	arrows: Arrow[];
}

function resolvePreview(lesson: Lesson): ResolvedPreview | null {
	const example = PREVIEW_EXAMPLES[lesson.id];
	if (example) {
		const arrow = hintArrow(example.fen, example.move);
		return {
			fen: example.fen,
			orientation: example.orientation ?? boardOrientation(example.fen),
			arrows: arrow ? [arrow] : []
		};
	}
	const step = previewStep(lesson);
	if (!step) return null;
	return {
		fen: step.fen,
		orientation: boardOrientation(step.fen),
		arrows: previewArrows(lesson, step)
	};
}

/** Non-interactive preview board shown behind a lesson card's text. */
export function LessonPreview({ lesson }: { lesson: Lesson }) {
	const preview = resolvePreview(lesson);
	if (!preview) return <div className="bg-muted aspect-square h-full shrink-0" />;

	return (
		<div
			aria-hidden
			className="pointer-events-none relative aspect-square h-full shrink-0 select-none"
		>
			<Chessboard
				options={{
					position: preview.fen,
					boardOrientation: preview.orientation,
					allowDragging: false,
					allowDrawingArrows: false,
					showAnimations: false,
					showNotation: false,
					arrows: preview.arrows,
					boardStyle: { width: "100%", height: "100%", overflow: "hidden" },
					darkSquareStyle: { backgroundColor: "var(--board-dark)" },
					lightSquareStyle: { backgroundColor: "var(--board-light)" }
				}}
			/>
		</div>
	);
}
