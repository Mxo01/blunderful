import { Chess } from "chess.js";
import { describe, expect, it } from "vite-plus/test";
import { PIECE_LESSONS } from "./content/piece-lessons";
import {
	LESSONS,
	exerciseCount,
	exerciseNumberAt,
	findLesson,
	isExerciseStep,
	lessonsForPiece
} from "./lessons";
import { PIECES, type Lesson, type LessonMove, type LessonStep, type PieceKind } from "./types";
import { validateLessons } from "./validate";

interface PieceLessonFact {
	id: string;
	title: string;
	piece: PieceKind;
	stepCount: number;
	movesFrom: string;
	captureMove: string;
}

const PIECE_LESSON_FACTS: readonly PieceLessonFact[] = [
	{
		id: "piece-king",
		title: "The king",
		piece: "king",
		stepCount: 4,
		movesFrom: "d4",
		captureMove: "Kxd5"
	},
	{
		id: "piece-queen",
		title: "The queen",
		piece: "queen",
		stepCount: 4,
		movesFrom: "d4",
		captureMove: "Qxh5"
	},
	{
		id: "piece-rook",
		title: "The rook",
		piece: "rook",
		stepCount: 4,
		movesFrom: "d4",
		captureMove: "Rxa5"
	},
	{
		id: "piece-bishop",
		title: "The bishop",
		piece: "bishop",
		stepCount: 4,
		movesFrom: "d4",
		captureMove: "Bxh6"
	},
	{
		id: "piece-knight",
		title: "The knight",
		piece: "knight",
		stepCount: 4,
		movesFrom: "d4",
		captureMove: "Nxf3"
	},
	{
		id: "piece-pawn",
		title: "The pawn",
		piece: "pawn",
		stepCount: 4,
		movesFrom: "e2",
		captureMove: "exd5"
	}
];

interface ApprovedLessonFact {
	id: string;
	title: string;
	stepCount: number;
	requiredLines: readonly (readonly LessonMove[])[];
}

const APPROVED_LESSON_FACTS: readonly ApprovedLessonFact[] = [
	{
		id: "capturing",
		title: "Capturing and piece values",
		stepCount: 6,
		requiredLines: [["exd5"], ["Bxh7"], ["Rxd5"], ["Rxa8", "Rxa8"]]
	},
	{
		id: "castling",
		title: "Castling",
		stepCount: 4,
		requiredLines: [["O-O"], ["O-O-O"]]
	},
	{
		id: "en-passant-promotion",
		title: "En passant and promotion",
		stepCount: 4,
		requiredLines: [["exd6"], ["e8=Q"]]
	},
	{
		id: "check-checkmate-stalemate",
		title: "Check, checkmate and stalemate",
		stepCount: 5,
		requiredLines: [[["Kd1", "Kd2", "Kf2"]], ["Qg7#"]]
	},
	{
		id: "back-rank-mate",
		title: "The back-rank mate",
		stepCount: 4,
		requiredLines: [["Rd8#"], ["Qc8#"]]
	}
];

interface ExistingStrategyFact {
	id: string;
	title: string;
	stepCount: number;
	exerciseCount: number;
	requiredLines: readonly (readonly LessonMove[])[];
}

const EXISTING_STRATEGY_FACTS: readonly ExistingStrategyFact[] = [
	{
		id: "strategy-fork",
		title: "The fork",
		stepCount: 4,
		exerciseCount: 3,
		requiredLines: [["Nc7+"], ["Qd5+"], ["d5"]]
	},
	{
		id: "strategy-pin",
		title: "The pin",
		stepCount: 4,
		exerciseCount: 3,
		requiredLines: [["Bb5"], ["Bxc6+"], ["Rxe5+"]]
	},
	{
		id: "strategy-skewer",
		title: "The skewer",
		stepCount: 4,
		exerciseCount: 2,
		requiredLines: [["Re1+"], ["Qh5+"]]
	},
	{
		id: "strategy-discovered-attack",
		title: "The discovered attack",
		stepCount: 4,
		exerciseCount: 2,
		requiredLines: [["Nd6+"], ["Ne6+"]]
	}
];

interface NewStrategyFact {
	id: string;
	title: string;
}

const NEW_STRATEGY_FACTS: readonly NewStrategyFact[] = [
	{ id: "strategy-opposition", title: "The opposition" },
	{ id: "strategy-queen-mate", title: "King and queen mate" },
	{ id: "strategy-rook-mate", title: "King and rook mate" },
	{ id: "strategy-ladder-mate", title: "The ladder mate" },
	{ id: "strategy-promotion-race", title: "The promotion race" },
	{ id: "strategy-deflection", title: "Deflection" },
	{ id: "strategy-decoy", title: "The decoy" },
	{ id: "strategy-removing-the-defender", title: "Removing the defender" },
	{ id: "strategy-overloading", title: "Overloading" },
	{ id: "strategy-zwischenzug", title: "Zwischenzug" },
	{ id: "strategy-double-check", title: "Double check" },
	{ id: "strategy-smothered-mate", title: "The smothered mate" },
	{ id: "strategy-interference", title: "Interference" },
	{ id: "strategy-clearance", title: "The clearance sacrifice" },
	{ id: "strategy-x-ray", title: "The X-ray" },
	{ id: "strategy-greek-gift", title: "The Greek gift sacrifice" },
	{ id: "strategy-anastasias-mate", title: "Anastasia's mate" },
	{ id: "strategy-windmill", title: "The windmill" }
];

const EXPECTED_LESSON_COUNT = 33;
const NEW_STRATEGY_STEP_COUNT = 4;
const NEW_STRATEGY_EXERCISE_COUNT = 3;
const FIXTURE_START_FEN = "rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1";
const FIXTURE_ID = "fixture-lesson";
const FIXTURE_TITLE = "Fixture lesson";
const FIXTURE_SUMMARY = "Fixture summary.";
const FIXTURE_PROMPT = "Fixture prompt.";
const FIXTURE_SUCCESS = "Fixture success.";
const EXAMPLE_MOVE = "e4";
const NO_EXERCISES = 0;
const MIXED_EXERCISE_COUNT = 2;
const SLIDE_INDEX = 0;
const FIRST_EXERCISE_INDEX = 1;
const FIRST_EXERCISE_NUMBER = 1;
const MIDDLE_EXERCISE_INDEX = 2;
const MIDDLE_EXERCISE_NUMBER = 2;
const FINAL_SLIDE_INDEX = 3;
const LAST_EXERCISE_INDEX = 4;
const LAST_EXERCISE_NUMBER = 3;
const NEGATIVE_INDEX = -1;
const SPARSE_STEP_COUNT = 3;
const SPARSE_EXERCISE_INDEX = 2;
const SPARSE_EXERCISE_NUMBER = 2;

function makeStep(overrides: Partial<LessonStep> = {}): LessonStep {
	return {
		fen: FIXTURE_START_FEN,
		prompt: FIXTURE_PROMPT,
		line: [],
		success: FIXTURE_SUCCESS,
		...overrides
	};
}

function makeExerciseStep(): LessonStep {
	return makeStep({ line: [EXAMPLE_MOVE] });
}

function makeLesson(steps: readonly LessonStep[]): Lesson {
	return {
		id: FIXTURE_ID,
		title: FIXTURE_TITLE,
		summary: FIXTURE_SUMMARY,
		steps
	};
}

function lessonLines(lesson: Lesson): readonly (readonly LessonMove[])[] {
	return lesson.steps.map((step) => step.line);
}

function singleLegalSan(line: readonly LessonMove[]): string {
	const [move] = line;
	if (typeof move !== "string") throw new Error("Expected a single SAN move.");
	return move;
}

describe("learn content", () => {
	it("passes lesson validation", () => {
		// GIVEN
		const testSubject = validateLessons;

		// WHEN
		const result = testSubject(LESSONS);

		// THEN
		expect(result).toEqual([]);
	});

	it("lists the piece lessons in piece order with titles and steps", () => {
		// GIVEN
		const testSubject = PIECE_LESSONS;
		const expected = PIECE_LESSON_FACTS.map(({ id, title, piece, stepCount }) => ({
			id,
			title,
			piece,
			stepCount
		}));

		// WHEN
		const result = testSubject.map((lesson) => ({
			id: lesson.id,
			title: lesson.title,
			piece: lesson.piece,
			stepCount: lesson.steps.length
		}));

		// THEN
		expect(result).toEqual(expected);
		expect(testSubject.map((lesson) => lesson.piece)).toEqual([...PIECES]);
	});

	it.each(PIECE_LESSON_FACTS)("teaches $piece with a board walkthrough and a capture", (fact) => {
		// GIVEN
		const testSubject = PIECE_LESSONS;
		const lesson = testSubject.find((candidate) => candidate.id === fact.id);

		// WHEN
		const lines = lesson ? lessonLines(lesson) : [];

		// THEN
		expect(lesson).toBeDefined();
		if (!lesson) return;
		expect(lesson.title).toBe(fact.title);
		expect(lesson.piece).toBe(fact.piece);
		expect(lesson.steps).toHaveLength(fact.stepCount);
		expect(lesson.steps[0]?.movesFrom).toBe(fact.movesFrom);
		expect(lesson.steps[0]?.line).toEqual([]);
		expect(lesson.steps.at(-1)?.line).toEqual([]);
		expect(lines).toContainEqual([fact.captureMove]);
	});

	it("lists the piece, basic and strategy lessons in catalog order", () => {
		// GIVEN
		const testSubject = LESSONS;
		const expectedIds = [
			...PIECE_LESSON_FACTS.map((fact) => fact.id),
			...APPROVED_LESSON_FACTS.map((fact) => fact.id),
			...EXISTING_STRATEGY_FACTS.map((fact) => fact.id),
			...NEW_STRATEGY_FACTS.map((fact) => fact.id)
		];
		const basicsStart = PIECE_LESSONS.length;
		const basicsEnd = basicsStart + APPROVED_LESSON_FACTS.length;

		// WHEN
		const piecePrefix = testSubject.slice(0, PIECE_LESSONS.length);
		const basics = testSubject.slice(basicsStart, basicsEnd);
		const strategies = testSubject.slice(basicsEnd);

		// THEN
		expect(testSubject).toHaveLength(EXPECTED_LESSON_COUNT);
		expect(testSubject.map((lesson) => lesson.id)).toEqual(expectedIds);
		expect(piecePrefix).toEqual(PIECE_LESSONS);
		expect(basics.map((lesson) => lesson.id)).toEqual(APPROVED_LESSON_FACTS.map((fact) => fact.id));
		expect(basics.every((lesson) => lesson.piece === undefined)).toBe(true);
		expect(basics.every((lesson) => lesson.track === undefined)).toBe(true);
		expect(strategies.every((lesson) => lesson.track === "strategies")).toBe(true);
		expect(strategies.every((lesson) => lesson.piece === undefined)).toBe(true);
	});

	it.each(APPROVED_LESSON_FACTS)("keeps the expected facts for $id", (fact) => {
		// GIVEN
		const testSubject = LESSONS;
		const lesson = testSubject.find((candidate) => candidate.id === fact.id);

		// WHEN
		const lines = lesson ? lessonLines(lesson) : [];

		// THEN
		expect(lesson).toBeDefined();
		if (!lesson) return;
		expect(lesson.title).toBe(fact.title);
		expect(lesson.steps).toHaveLength(fact.stepCount);
		expect(lesson.steps.some((step) => step.line.length === 0)).toBe(true);
		expect(lesson.steps.some((step) => step.line.length > 0)).toBe(true);
		for (const expectedLine of fact.requiredLines) {
			expect(lines).toContainEqual(expectedLine);
		}
	});

	it.each(EXISTING_STRATEGY_FACTS)("keeps the existing strategy facts for $id", (fact) => {
		// GIVEN
		const testSubject = LESSONS;
		const lesson = testSubject.find((candidate) => candidate.id === fact.id);

		// WHEN
		const lines = lesson ? lessonLines(lesson) : [];
		const exercises = lesson ? exerciseCount(lesson) : 0;

		// THEN
		expect(lesson).toBeDefined();
		if (!lesson) return;
		expect(lesson.title).toBe(fact.title);
		expect(lesson.track).toBe("strategies");
		expect(lesson.piece).toBeUndefined();
		expect(lesson.steps).toHaveLength(fact.stepCount);
		expect(exercises).toBe(fact.exerciseCount);
		for (const expectedLine of fact.requiredLines) {
			expect(lines).toContainEqual(expectedLine);
		}
	});

	it.each(NEW_STRATEGY_FACTS)(
		"teaches $id with an intro slide and three single-move exercises",
		(fact) => {
			// GIVEN
			const testSubject = LESSONS;
			const lesson = testSubject.find((candidate) => candidate.id === fact.id);

			// WHEN
			expect(lesson).toBeDefined();
			if (!lesson) return;
			const [intro, ...exercises] = lesson.steps;
			const acceptedMoves = exercises.map((step) => ({
				line: step.line,
				legalMoves: new Chess(step.fen).moves()
			}));

			// THEN
			expect(lesson.title).toBe(fact.title);
			expect(lesson.track).toBe("strategies");
			expect(lesson.piece).toBeUndefined();
			expect(lesson.steps).toHaveLength(NEW_STRATEGY_STEP_COUNT);
			expect(intro?.line).toEqual([]);
			expect(exercises).toHaveLength(NEW_STRATEGY_EXERCISE_COUNT);
			for (const { line, legalMoves } of acceptedMoves) {
				expect(line).toHaveLength(1);
				expect(legalMoves).toContain(singleLegalSan(line));
			}
		}
	);
});

describe("findLesson", () => {
	it("finds every published lesson by id", () => {
		// GIVEN
		const testSubject = findLesson;

		// WHEN
		const results = LESSONS.map((lesson) => testSubject(lesson.id));

		// THEN
		expect(results).toEqual([...LESSONS]);
		results.forEach((lesson, index) => {
			expect(lesson).toBe(LESSONS[index]);
		});
	});

	it("returns undefined for an unknown id", () => {
		// GIVEN
		const testSubject = findLesson;

		// WHEN
		const result = testSubject("missing-lesson");

		// THEN
		expect(result).toBeUndefined();
	});
});

describe("lessonsForPiece", () => {
	it.each(PIECE_LESSON_FACTS)("returns only the $piece lesson without mutating content", (fact) => {
		// GIVEN
		const testSubject = lessonsForPiece;
		const lessonCountBefore = LESSONS.length;
		const pieceCountBefore = PIECE_LESSONS.length;

		// WHEN
		const first = testSubject(fact.piece);
		const second = testSubject(fact.piece);

		// THEN
		expect(first.map((lesson) => lesson.id)).toEqual([fact.id]);
		expect(first.every((lesson) => lesson.piece === fact.piece)).toBe(true);
		expect(second).not.toBe(first);
		expect(LESSONS).toHaveLength(lessonCountBefore);
		expect(PIECE_LESSONS).toHaveLength(pieceCountBefore);
	});
});

describe("isExerciseStep", () => {
	it.each([
		{ label: "exercise", step: makeExerciseStep(), expected: true },
		{ label: "slide", step: makeStep(), expected: false }
	])("returns $expected for a $label step", ({ step, expected }) => {
		// GIVEN
		const testSubject = isExerciseStep;

		// WHEN
		const result = testSubject(step);

		// THEN
		expect(result).toBe(expected);
	});
});

describe("exerciseCount", () => {
	it.each([
		{
			label: "mixed lesson",
			steps: [makeStep(), makeExerciseStep(), makeStep(), makeExerciseStep()],
			expected: MIXED_EXERCISE_COUNT
		},
		{
			label: "slide-only lesson",
			steps: [makeStep(), makeStep()],
			expected: NO_EXERCISES
		},
		{ label: "empty lesson", steps: [], expected: NO_EXERCISES }
	])("counts exercises in a $label", ({ steps, expected }) => {
		// GIVEN
		const testSubject = exerciseCount;
		const lesson = makeLesson(steps);

		// WHEN
		const result = testSubject(lesson);

		// THEN
		expect(result).toBe(expected);
	});
});

describe("exerciseNumberAt", () => {
	const mixedSteps = [
		makeStep(),
		makeExerciseStep(),
		makeExerciseStep(),
		makeStep(),
		makeExerciseStep()
	];
	const mixedLesson = makeLesson(mixedSteps);

	it.each([
		{ label: "slide", index: SLIDE_INDEX, expected: null },
		{ label: "first exercise", index: FIRST_EXERCISE_INDEX, expected: FIRST_EXERCISE_NUMBER },
		{
			label: "middle exercise",
			index: MIDDLE_EXERCISE_INDEX,
			expected: MIDDLE_EXERCISE_NUMBER
		},
		{ label: "final slide", index: FINAL_SLIDE_INDEX, expected: null },
		{
			label: "last exercise",
			index: LAST_EXERCISE_INDEX,
			expected: LAST_EXERCISE_NUMBER
		},
		{ label: "index past the end", index: mixedSteps.length, expected: null },
		{ label: "negative index", index: NEGATIVE_INDEX, expected: null }
	])("returns $expected for the $label", ({ index, expected }) => {
		// GIVEN
		const testSubject = exerciseNumberAt;

		// WHEN
		const result = testSubject(mixedLesson, index);

		// THEN
		expect(result).toBe(expected);
	});

	it("skips holes before the exercise step", () => {
		// GIVEN
		const testSubject = exerciseNumberAt;
		const sparseSteps = new Array<LessonStep>(SPARSE_STEP_COUNT);
		sparseSteps[SLIDE_INDEX] = makeExerciseStep();
		sparseSteps[SPARSE_EXERCISE_INDEX] = makeExerciseStep();
		const lesson = makeLesson(sparseSteps);

		// WHEN
		const result = testSubject(lesson, SPARSE_EXERCISE_INDEX);

		// THEN
		expect(result).toBe(SPARSE_EXERCISE_NUMBER);
	});
});
