import { render } from "@testing-library/react";
import type { ChessboardOptions } from "react-chessboard";
import { afterEach, beforeEach, describe, expect, it, vi } from "vite-plus/test";
import { HINT_ARROW_COLOR } from "@/lib/learn/arrows";
import { LESSONS } from "@/lib/learn/lessons";
import type { Lesson, LessonStep, LessonTrack } from "@/lib/learn/types";
import { LessonPreview, PREVIEW_EXAMPLES } from "./lesson-preview";

const capturedBoard = vi.hoisted(() => ({ options: null as ChessboardOptions | null }));
const arrowsBox = vi.hoisted(() => ({ forceNull: false }));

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

vi.mock("@/lib/learn/arrows", async (importOriginal) => {
	const actual = await importOriginal<typeof import("@/lib/learn/arrows")>();
	return {
		...actual,
		arrowForMove: (
			fen: Parameters<typeof actual.arrowForMove>[0],
			move: Parameters<typeof actual.arrowForMove>[1]
		) => (arrowsBox.forceNull ? null : actual.arrowForMove(fen, move))
	};
});

const START_FEN = "rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1";
const BLACK_TO_MOVE_FEN = "rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR b KQkq - 0 1";
const PAWN_FORK_FEN = "7k/8/8/3p4/4P3/8/8/7K w - - 0 1";
const PAWN_SQUARE = "e4";
const QUIET_ARROW_COLOR = "#3b82f6";
const CAPTURE_ARROW_COLOR = "#ef4444";
const STRATEGIES_TRACK: LessonTrack = "strategies";
const INVALID_SAN = "Qa9";

function makeStep(overrides: Partial<LessonStep> = {}): LessonStep {
	return {
		fen: START_FEN,
		prompt: "Move the piece.",
		line: [],
		success: "Well done.",
		...overrides
	};
}

function makeLesson(overrides: Partial<Lesson> = {}): Lesson {
	return {
		id: "unknown-lesson",
		title: "Unknown lesson",
		summary: "A lesson that is not curated.",
		steps: [makeStep()],
		...overrides
	};
}

function makeStrategyLesson(steps: readonly LessonStep[], id = "unknown-strategy"): Lesson {
	return makeLesson({ id, track: STRATEGIES_TRACK, steps });
}

function requireLesson(id: string): Lesson {
	const lesson = LESSONS.find((candidate) => candidate.id === id);
	if (!lesson) throw new Error(`missing lesson ${id}`);
	return lesson;
}

function requireExample(id: string): (typeof PREVIEW_EXAMPLES)[string] {
	const example = PREVIEW_EXAMPLES[id];
	if (!example) throw new Error(`missing preview example ${id}`);
	return example;
}

function renderPreview(lesson: Lesson) {
	capturedBoard.options = null;
	return render(<LessonPreview lesson={lesson} />);
}

const LISTED_LESSONS = LESSONS.filter(
	(lesson) => lesson.track === STRATEGIES_TRACK || lesson.piece === undefined
);
const LISTED_LESSON_CASES = LISTED_LESSONS.map((lesson) => ({ name: lesson.id, lesson }));

describe("LessonPreview", () => {
	beforeEach(() => {
		capturedBoard.options = null;
		arrowsBox.forceNull = false;
	});

	afterEach(() => {
		arrowsBox.forceNull = false;
	});

	it.each(LISTED_LESSON_CASES)(
		"shows the curated preview and orange hint arrow for $name",
		({ lesson }) => {
			// GIVEN a listed lesson with a curated preview example
			const example = requireExample(lesson.id);
			const expectedOrientation =
				example.orientation ?? (example.fen.split(" ")[1] === "b" ? "black" : "white");

			// WHEN the preview renders
			const testSubject = renderPreview(lesson);

			// THEN the curated position, orientation and hint arrow are used
			expect(capturedBoard.options?.position).toBe(example.fen);
			expect(capturedBoard.options?.boardOrientation).toBe(expectedOrientation);
			expect(capturedBoard.options?.arrows).toHaveLength(1);
			expect(capturedBoard.options?.arrows?.[0]).toMatchObject({ color: HINT_ARROW_COLOR });
			expect(testSubject.getByTestId("chessboard-stub")).toBeInTheDocument();
		}
	);

	it("overrides the orientation for the promotion example even though black is to move", () => {
		// GIVEN the en passant and promotion lesson whose curated position has black to move
		const lesson = requireLesson("en-passant-promotion");
		const example = requireExample(lesson.id);
		expect(example.fen.split(" ")[1]).toBe("b");

		// WHEN the preview renders
		renderPreview(lesson);

		// THEN the curated orientation override keeps white at the bottom
		expect(capturedBoard.options?.position).toBe(example.fen);
		expect(capturedBoard.options?.boardOrientation).toBe("white");
		expect(capturedBoard.options?.arrows?.[0]).toMatchObject({ color: HINT_ARROW_COLOR });
	});

	it("renders a locked white-side fallback board with quiet and capture move arrows", () => {
		// GIVEN an unknown lesson whose step highlights a pawn's legal moves
		const lesson = makeLesson({
			steps: [makeStep({ fen: PAWN_FORK_FEN, movesFrom: PAWN_SQUARE })]
		});

		// WHEN the preview renders
		const testSubject = renderPreview(lesson);

		// THEN the board shows the fallback step locked, without notation or animation
		expect(testSubject.getByTestId("chessboard-stub")).toBeInTheDocument();
		expect(capturedBoard.options).toMatchObject({
			position: PAWN_FORK_FEN,
			boardOrientation: "white",
			allowDragging: false,
			allowDrawingArrows: false,
			showNotation: false,
			showAnimations: false
		});

		// THEN quiet moves draw blue and captures draw red, without a hint arrow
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
		expect(wrapper).toHaveClass("pointer-events-none", "select-none");
	});

	it("orients a fallback board for black when black is to move and draws no arrows", () => {
		// GIVEN a fallback step with black to move and no guide squares
		const lesson = makeLesson({
			steps: [makeStep({ fen: BLACK_TO_MOVE_FEN })]
		});

		// WHEN the preview renders
		renderPreview(lesson);

		// THEN the board is flipped for black and has no arrows
		expect(capturedBoard.options?.position).toBe(BLACK_TO_MOVE_FEN);
		expect(capturedBoard.options?.boardOrientation).toBe("black");
		expect(capturedBoard.options?.arrows).toEqual([]);
	});

	it.each([
		{ name: "non-strategy lesson", track: undefined },
		{ name: "strategies lesson", track: STRATEGIES_TRACK }
	])("renders a plain placeholder when a $name has no steps", ({ track }) => {
		// GIVEN a lesson without steps
		const lesson = makeLesson({ track, steps: [] });

		// WHEN the preview renders
		const testSubject = renderPreview(lesson);

		// THEN a muted square stands in for the board and no chessboard mounts
		expect(testSubject.queryByTestId("chessboard-stub")).toBeNull();
		expect(testSubject.container.firstElementChild).toHaveClass(
			"bg-muted",
			"aspect-square",
			"h-full",
			"shrink-0"
		);
	});

	it("picks the first single-move strategy exercise that has a legal hint arrow", () => {
		// GIVEN a strategy lesson with a slide, an invalid single move, a multi-move line and a legal single move
		const lesson = makeStrategyLesson([
			makeStep({ line: [] }),
			makeStep({ line: [INVALID_SAN] }),
			makeStep({ line: ["e5", "exd5"] }),
			makeStep({ fen: PAWN_FORK_FEN, line: ["exd5"] })
		]);

		// WHEN the preview renders
		renderPreview(lesson);

		// THEN the legal single-move exercise is chosen with its orange hint arrow
		expect(capturedBoard.options?.position).toBe(PAWN_FORK_FEN);
		expect(capturedBoard.options?.boardOrientation).toBe("white");
		expect(capturedBoard.options?.arrows).toEqual([
			{ startSquare: "e4", endSquare: "d5", color: HINT_ARROW_COLOR }
		]);
	});

	it("falls back to the first strategy exercise when none has a single-move solution", () => {
		// GIVEN a strategy lesson whose only exercise has a multi-move line
		const lesson = makeStrategyLesson([
			makeStep({ line: [] }),
			makeStep({ fen: PAWN_FORK_FEN, line: ["e5", "exd5"] })
		]);

		// WHEN the preview renders
		renderPreview(lesson);

		// THEN the first exercise is drawn and its first move becomes the hint arrow
		expect(capturedBoard.options?.position).toBe(PAWN_FORK_FEN);
		expect(capturedBoard.options?.arrows).toEqual([
			{ startSquare: "e4", endSquare: "e5", color: HINT_ARROW_COLOR }
		]);
	});

	it("draws no hint arrow when the fallback strategy exercise has an invalid move", () => {
		// GIVEN a strategy lesson whose only exercise has an invalid move
		const lesson = makeStrategyLesson([makeStep({ line: [] }), makeStep({ line: [INVALID_SAN] })]);

		// WHEN the preview renders
		renderPreview(lesson);

		// THEN the exercise position is used with no arrows
		expect(capturedBoard.options?.position).toBe(START_FEN);
		expect(capturedBoard.options?.arrows).toEqual([]);
	});

	it("falls back to the first slide arrowless when a strategy lesson has no exercises", () => {
		// GIVEN a strategy lesson made only of explanation slides
		const lesson = makeStrategyLesson([
			makeStep({ fen: PAWN_FORK_FEN, line: [] }),
			makeStep({ fen: BLACK_TO_MOVE_FEN, line: [] })
		]);

		// WHEN the preview renders
		renderPreview(lesson);

		// THEN the first slide position is used with no solution arrow
		expect(capturedBoard.options?.position).toBe(PAWN_FORK_FEN);
		expect(capturedBoard.options?.arrows).toEqual([]);
	});

	it("does not duplicate a strategy hint arrow already drawn from the highlighted square", () => {
		// GIVEN a single-move strategy exercise whose answer is also one of the highlighted moves
		const lesson = makeStrategyLesson([
			makeStep({ fen: PAWN_FORK_FEN, movesFrom: PAWN_SQUARE, line: ["exd5"] })
		]);

		// WHEN the preview renders
		renderPreview(lesson);

		// THEN the two highlighted arrows remain and no orange duplicate is added
		expect(capturedBoard.options?.arrows).toHaveLength(2);
		expect(capturedBoard.options?.arrows).toEqual(
			expect.arrayContaining([
				{ startSquare: PAWN_SQUARE, endSquare: "e5", color: QUIET_ARROW_COLOR },
				{ startSquare: PAWN_SQUARE, endSquare: "d5", color: CAPTURE_ARROW_COLOR }
			])
		);
		expect(capturedBoard.options?.arrows?.some((arrow) => arrow.color === HINT_ARROW_COLOR)).toBe(
			false
		);
	});

	it("adds a distinct strategy hint arrow even when highlighted moves share its start square", () => {
		// GIVEN a castling solution from e1 alongside the king's ordinary move arrows from e1
		const lesson = makeStrategyLesson([
			makeStep({
				fen: "r3k2r/8/8/8/8/8/8/R3K2R w KQkq - 0 1",
				movesFrom: "e1",
				line: ["O-O"]
			})
		]);

		// WHEN the preview renders
		renderPreview(lesson);

		// THEN the castling hint arrow is appended because the ordinary king arrows do not match it
		expect(capturedBoard.options?.arrows).toEqual(
			expect.arrayContaining([
				expect.objectContaining({ startSquare: "e1", color: HINT_ARROW_COLOR })
			])
		);
	});

	it("adds a distinct strategy hint arrow whose starting square differs from the highlighted moves", () => {
		// GIVEN a strategy exercise that highlights pawn moves but answers with the queen
		const lesson = makeStrategyLesson([
			makeStep({
				fen: "7k/8/8/3p4/4P3/8/8/3Q3K w - - 0 1",
				movesFrom: PAWN_SQUARE,
				line: ["Qxd5"]
			})
		]);

		// WHEN the preview renders
		renderPreview(lesson);

		// THEN the pawn arrows and the distinct orange queen hint arrow are all drawn
		expect(capturedBoard.options?.arrows).toHaveLength(3);
		expect(capturedBoard.options?.arrows).toEqual(
			expect.arrayContaining([
				expect.objectContaining({
					startSquare: "d1",
					endSquare: "d5",
					color: HINT_ARROW_COLOR
				})
			])
		);
	});

	it("omits the curated arrow when the example move cannot be converted to an arrow", () => {
		// GIVEN arrow resolution fails for a curated lesson
		arrowsBox.forceNull = true;
		const example = requireExample("capturing");

		// WHEN the preview renders
		const testSubject = renderPreview(makeLesson({ id: "capturing", steps: [] }));

		// THEN the curated position still renders without arrows
		expect(capturedBoard.options?.position).toBe(example.fen);
		expect(capturedBoard.options?.arrows).toEqual([]);
		expect(testSubject.getByTestId("chessboard-stub")).toBeInTheDocument();
	});
});
