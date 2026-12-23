import { Chessboard, type Arrow } from "react-chessboard";
import { arrowsFromPosition } from "@/lib/learn/arrows";
import type { Lesson } from "@/lib/learn/types";

const QUIET_ARROW_COLOR = "#3b82f6";
const CAPTURE_ARROW_COLOR = "#ef4444";

function boardOrientation(fen: string): "white" | "black" {
	return fen.split(" ")[1] === "b" ? "black" : "white";
}

/** Non-interactive first-step board shown behind a lesson card's text. */
export function LessonPreview({ lesson }: { lesson: Lesson }) {
	const step = lesson.steps[0];
	if (!step) return <div className="bg-muted aspect-square h-full shrink-0" />;

	const arrows: Arrow[] = step.movesFrom
		? arrowsFromPosition(step.fen, step.movesFrom).map((arrow) => ({
				startSquare: arrow.from,
				endSquare: arrow.to,
				color: arrow.capture ? CAPTURE_ARROW_COLOR : QUIET_ARROW_COLOR
			}))
		: [];

	return (
		<div
			aria-hidden
			className="pointer-events-none relative aspect-square h-full shrink-0 select-none"
		>
			<Chessboard
				options={{
					position: step.fen,
					boardOrientation: boardOrientation(step.fen),
					allowDragging: false,
					allowDrawingArrows: false,
					showAnimations: false,
					showNotation: false,
					arrows,
					boardStyle: { width: "100%", height: "100%", overflow: "hidden" },
					darkSquareStyle: { backgroundColor: "var(--board-dark)" },
					lightSquareStyle: { backgroundColor: "var(--board-light)" }
				}}
			/>
		</div>
	);
}
