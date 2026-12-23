import { describe, expect, it } from "vite-plus/test";
import { PIECE_LESSONS } from "./content/piece-lessons";
import { LESSONS, findLesson, lessonsForPiece } from "./lessons";
import { PIECES, type Lesson, type LessonMove, type PieceKind } from "./types";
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

function lessonLines(lesson: Lesson): readonly (readonly LessonMove[])[] {
	return lesson.steps.map((step) => step.line);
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

	it("appends the approved lessons after the piece lessons", () => {
		// GIVEN
		const testSubject = LESSONS;
		const approvedIds = APPROVED_LESSON_FACTS.map((fact) => fact.id);

		// WHEN
		const piecePrefix = testSubject.slice(0, PIECE_LESSONS.length);
		const approvedLessons = testSubject.slice(PIECE_LESSONS.length);

		// THEN
		expect(testSubject).toHaveLength(PIECE_LESSONS.length + APPROVED_LESSON_FACTS.length);
		expect(piecePrefix).toEqual(PIECE_LESSONS);
		expect(approvedLessons.map((lesson) => lesson.id)).toEqual(approvedIds);
		expect(approvedLessons.every((lesson) => lesson.piece === undefined)).toBe(true);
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
