import { render } from "@testing-library/react";
import type { ChessboardOptions } from "react-chessboard";
import { beforeEach, describe, expect, it, vi } from "vite-plus/test";
import type { Lesson, LessonStep } from "@/lib/learn/types";
import { LessonPreview } from "./lesson-preview";

const capturedBoard = vi.hoisted(() => ({ options: null as ChessboardOptions | null }));

vi.mock("react-chessboard", async (importOriginal) => {
	const actual = await importOriginal<typeof import("react-chessboard")>();
	return {
		...actual,
		Chessboard: ({ options }: { options?: ChessboardOptions }) => {
			capturedBoard.options = options ?? null;
			return <div data-testid="chessboard-stub" />;
		}
	};
});

const START_FEN = "rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1";
const BLACK_TO_MOVE_FEN = "rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR b KQkq - 0 1";
const PAWN_FORK_FEN = "7k/8/8/3p4/4P3/8/8/7K w - - 0 1";
const PAWN_SQUARE = "e4";
const QUIET_ARROW_COLOR = "#3b82f6";
const CAPTURE_ARROW_COLOR = "#ef4444";

function makeStep(overrides: Partial<LessonStep> = {}): LessonStep {
	return {
		fen: START_FEN,
		prompt: "Move the piece.",
		line: [],
		success: "Well done.",
		...overrides
	};
}

function makeLesson(steps: readonly LessonStep[]): Lesson {
	return { id: "test-lesson", title: "Test lesson", summary: "A lesson for tests.", steps };
}

describe("LessonPreview", () => {
	beforeEach(() => {
		capturedBoard.options = null;
	});

	it("renders a locked white-side board with quiet and capture arrows", () => {
		// GIVEN a step with pawn moves to a quiet square and a capture
		const lesson = makeLesson([makeStep({ fen: PAWN_FORK_FEN, movesFrom: PAWN_SQUARE })]);

		// WHEN the preview renders
		const testSubject = render(<LessonPreview lesson={lesson} />);

		// THEN the board shows the position locked, without notation or animation
		expect(testSubject.getByTestId("chessboard-stub")).toBeInTheDocument();
		expect(capturedBoard.options).toMatchObject({
			position: PAWN_FORK_FEN,
			boardOrientation: "white",
			allowDragging: false,
			allowDrawingArrows: false,
			showNotation: false,
			showAnimations: false
		});

		// THEN the arrows colour quiet moves blue and captures red
		expect(capturedBoard.options?.arrows).toHaveLength(2);
		expect(capturedBoard.options?.arrows).toEqual(
			expect.arrayContaining([
				{ startSquare: PAWN_SQUARE, endSquare: "e5", color: QUIET_ARROW_COLOR },
				{ startSquare: PAWN_SQUARE, endSquare: "d5", color: CAPTURE_ARROW_COLOR }
			])
		);

		// THEN the wrapper is hidden from assistive tech and ignores pointer input
		const wrapper = testSubject.container.firstElementChild;
		expect(wrapper).toHaveAttribute("aria-hidden", "true");
		expect(wrapper).toHaveClass("pointer-events-none");
	});

	it("orients the board for black when black is to move and draws no arrows", () => {
		// GIVEN a step with black to move and no guide squares
		const lesson = makeLesson([makeStep({ fen: BLACK_TO_MOVE_FEN })]);

		// WHEN the preview renders
		render(<LessonPreview lesson={lesson} />);

		// THEN the board is flipped for black and has no arrows
		expect(capturedBoard.options?.position).toBe(BLACK_TO_MOVE_FEN);
		expect(capturedBoard.options?.boardOrientation).toBe("black");
		expect(capturedBoard.options?.arrows).toEqual([]);
	});

	it("renders a plain placeholder when the lesson has no steps", () => {
		// GIVEN a lesson without steps
		const lesson = makeLesson([]);

		// WHEN the preview renders
		const testSubject = render(<LessonPreview lesson={lesson} />);

		// THEN a muted square stands in for the board and no chessboard mounts
		expect(testSubject.queryByTestId("chessboard-stub")).toBeNull();
		expect(testSubject.container.firstElementChild).toHaveClass(
			"bg-muted",
			"aspect-square",
			"h-full",
			"shrink-0"
		);
	});
});
