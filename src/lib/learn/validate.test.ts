import { describe, expect, it } from "vite-plus/test";
import type { Lesson, LessonIssue, LessonMove, LessonStep, PieceKind } from "./types";
import { validateLesson, validateLessons } from "./validate";

const VALID_ID = "king-moves";
const OTHER_ID = "queen-moves";
const VALID_TITLE = "The king";
const VALID_SUMMARY = "Learn how the king moves.";
const VALID_PIECE: PieceKind = "king";
const INVALID_PIECE = "dragon" as PieceKind;
const VALID_FEN = "7k/8/8/8/4K3/8/8/8 w - - 0 1";
const INVALID_FEN = "not-a-fen";
const NO_ARROW_FEN = "7k/8/8/8/8/p7/P7/7K w - - 0 1";
const VALID_PROMPT = "Move your king up to e5.";
const VALID_SUCCESS = "Ke5 moves the king one square up.";
const VALID_HINT = "The king moves one square in any direction.";
const VALID_MOVE = "Ke5";
const ALTERNATIVE_MOVE = "Kd5";
const REPLY_MOVE = "Kg7";
const LATER_LEARNER_MOVE = "Kd6";
const LATER_ALTERNATIVE_MOVE = "Ke6";
const OPPONENT_ONLY_MOVE = "Kh7";
const WRONG_MOVE = "Kd4";
const WRONG_EXPLANATION = "Kd4 is legal but the task asks for e5.";
const ILLEGAL_SAN = "Qh5";
const BLANK = "   ";
const KING_SQUARE = "e4";
const EMPTY_SQUARE = "a1";
const OPPONENT_KING_SQUARE = "h8";
const BLOCKED_PAWN_SQUARE = "a2";
const INVALID_SQUARE = "z9";

const makeStep = (overrides: Partial<LessonStep> = {}): LessonStep => ({
	fen: VALID_FEN,
	prompt: VALID_PROMPT,
	line: [VALID_MOVE],
	hints: [VALID_HINT],
	wrong: { [WRONG_MOVE]: WRONG_EXPLANATION },
	success: VALID_SUCCESS,
	...overrides
});

const makeLesson = (overrides: Partial<Lesson> = {}): Lesson => ({
	id: VALID_ID,
	title: VALID_TITLE,
	summary: VALID_SUMMARY,
	piece: VALID_PIECE,
	steps: [makeStep()],
	...overrides
});

const makeLessons = (overrides: Partial<Lesson> = {}): Lesson[] => [
	makeLesson(overrides),
	makeLesson({ id: OTHER_ID })
];

const issuesForStep = (overrides: Partial<LessonStep> = {}): LessonIssue[] =>
	validateLesson(makeLesson({ steps: [makeStep(overrides)] }));

const stepIssue = (message: string, stepIndex = 0, lessonId = VALID_ID): LessonIssue => ({
	lessonId,
	stepIndex,
	message
});

const lessonIssue = (message: string, lessonId = VALID_ID): LessonIssue => ({
	lessonId,
	stepIndex: null,
	message
});

const LESSON_TEXT_CASES: readonly {
	name: string;
	overrides: Partial<Lesson>;
	message: string;
}[] = [
	{ name: "an empty title", overrides: { title: "" }, message: "title must not be empty" },
	{ name: "a blank title", overrides: { title: BLANK }, message: "title must not be empty" },
	{
		name: "an empty summary",
		overrides: { summary: "" },
		message: "summary must not be empty"
	},
	{
		name: "a blank summary",
		overrides: { summary: BLANK },
		message: "summary must not be empty"
	}
];

describe("validateLesson", () => {
	it("returns no issues for a valid lesson", () => {
		// GIVEN
		const lesson = makeLesson();
		const testSubject = validateLesson;

		// WHEN
		const result = testSubject(lesson);

		// THEN
		expect(result).toEqual([]);
	});

	it("accepts a step without hints, wrong moves or a line", () => {
		// GIVEN
		const lesson = makeLesson({
			steps: [makeStep({ line: [], hints: undefined, wrong: undefined })]
		});
		const testSubject = validateLesson;

		// WHEN
		const result = testSubject(lesson);

		// THEN
		expect(result).toEqual([]);
	});

	it.each(LESSON_TEXT_CASES)("reports $name", ({ overrides, message }) => {
		// GIVEN
		const testSubject = validateLesson;

		// WHEN
		const result = testSubject(makeLesson(overrides));

		// THEN
		expect(result).toEqual([lessonIssue(message)]);
	});

	it("accepts a lesson with no piece tag or a known piece", () => {
		// GIVEN
		const testSubject = validateLesson;

		// WHEN
		const withoutPiece = testSubject(makeLesson({ piece: undefined }));
		const withKnownPiece = testSubject(makeLesson({ piece: VALID_PIECE }));

		// THEN
		expect(withoutPiece).toEqual([]);
		expect(withKnownPiece).toEqual([]);
	});

	it("reports an unknown piece tag", () => {
		// GIVEN
		const testSubject = validateLesson;

		// WHEN
		const result = testSubject(makeLesson({ piece: INVALID_PIECE }));

		// THEN
		expect(result).toEqual([lessonIssue(`piece "${INVALID_PIECE}" is not a known piece`)]);
	});

	it("reports issues against the index of the offending step", () => {
		// GIVEN
		const lesson = makeLesson({ steps: [makeStep(), makeStep({ prompt: BLANK })] });
		const testSubject = validateLesson;

		// WHEN
		const result = testSubject(lesson);

		// THEN
		expect(result).toEqual([stepIssue("prompt must not be empty", 1)]);
	});
});

describe("validateLesson step content", () => {
	it("reports a blank prompt and success", () => {
		// GIVEN
		const testSubject = issuesForStep;

		// WHEN
		const result = testSubject({ prompt: BLANK, success: "" });

		// THEN
		expect(result).toEqual([
			stepIssue("prompt must not be empty"),
			stepIssue("success must not be empty")
		]);
	});

	it("reports a blank hint", () => {
		// GIVEN
		const testSubject = issuesForStep;

		// WHEN
		const result = testSubject({ hints: [VALID_HINT, BLANK] });

		// THEN
		expect(result).toEqual([stepIssue("hint must not be empty")]);
	});

	it("reports blank wrong keys and explanations", () => {
		// GIVEN
		const testSubject = issuesForStep;

		// WHEN
		const result = testSubject({
			wrong: { "": WRONG_EXPLANATION, [VALID_MOVE]: BLANK }
		});

		// THEN
		expect(result).toEqual([
			stepIssue("wrong move key must not be empty"),
			stepIssue(`wrong explanation for "${VALID_MOVE}" must not be empty`)
		]);
	});

	it("reports an invalid fen and skips line and wrong-move checks", () => {
		// GIVEN
		const testSubject = issuesForStep;

		// WHEN
		const result = testSubject({ fen: INVALID_FEN, prompt: BLANK, success: BLANK });

		// THEN
		expect(result).toEqual([
			stepIssue("prompt must not be empty"),
			stepIssue("success must not be empty"),
			stepIssue("fen is not a valid chess position")
		]);
	});

	it("reports a wrong move that is not legal at any learner position", () => {
		// GIVEN
		const testSubject = issuesForStep;

		// WHEN
		const result = testSubject({ wrong: { [ILLEGAL_SAN]: WRONG_EXPLANATION } });

		// THEN
		expect(result).toEqual([
			stepIssue(`wrong move "${ILLEGAL_SAN}" is not legal at any learner position`)
		]);
	});

	it("accepts a wrong move that is legal at a later learner position", () => {
		// GIVEN
		const line = [VALID_MOVE, REPLY_MOVE, LATER_LEARNER_MOVE];
		const testSubject = issuesForStep;

		// WHEN
		const result = testSubject({ line, wrong: { [LATER_LEARNER_MOVE]: WRONG_EXPLANATION } });

		// THEN
		expect(result).toEqual([]);
	});

	it("reports a wrong move that is legal only at an opponent position", () => {
		// GIVEN
		const line = [VALID_MOVE, REPLY_MOVE, LATER_LEARNER_MOVE];
		const testSubject = issuesForStep;

		// WHEN
		const result = testSubject({ line, wrong: { [OPPONENT_ONLY_MOVE]: WRONG_EXPLANATION } });

		// THEN
		expect(result).toEqual([
			stepIssue(`wrong move "${OPPONENT_ONLY_MOVE}" is not legal at any learner position`)
		]);
	});
});

describe("validateLesson movesFrom", () => {
	it("reports a movesFrom that is not a board square", () => {
		// GIVEN
		const testSubject = issuesForStep;

		// WHEN
		const result = testSubject({ movesFrom: INVALID_SQUARE });

		// THEN
		expect(result).toEqual([
			stepIssue(`movesFrom "${INVALID_SQUARE}" must be a board square like e2`)
		]);
	});

	it.each([
		{ name: "an empty square", square: EMPTY_SQUARE },
		{ name: "an opponent piece", square: OPPONENT_KING_SQUARE }
	])("reports a movesFrom holding $name", ({ square }) => {
		// GIVEN
		const testSubject = issuesForStep;

		// WHEN
		const result = testSubject({ movesFrom: square });

		// THEN
		expect(result).toEqual([
			stepIssue(`movesFrom "${square}" must hold a piece of the side to move`)
		]);
	});

	it("reports a movesFrom whose piece has no legal arrow", () => {
		// GIVEN
		const testSubject = issuesForStep;

		// WHEN
		const result = testSubject({
			fen: NO_ARROW_FEN,
			line: [],
			wrong: undefined,
			movesFrom: BLOCKED_PAWN_SQUARE
		});

		// THEN
		expect(result).toEqual([
			stepIssue(`movesFrom "${BLOCKED_PAWN_SQUARE}" must have at least one legal move arrow`)
		]);
	});

	it("accepts a movesFrom whose piece has legal arrows", () => {
		// GIVEN
		const testSubject = issuesForStep;

		// WHEN
		const result = testSubject({ movesFrom: KING_SQUARE });

		// THEN
		expect(result).toEqual([]);
	});
});

describe("validateLesson line", () => {
	const LINE_ERROR_CASES: readonly {
		name: string;
		line: readonly LessonMove[];
		message: string;
	}[] = [
		{
			name: "a blank learner move",
			line: [BLANK],
			message: "move 1: move must not be empty"
		},
		{
			name: "an illegal learner move",
			line: [ILLEGAL_SAN],
			message: `move 1: "${ILLEGAL_SAN}" is not a legal SAN move here`
		},
		{
			name: "an illegal opponent reply",
			line: [VALID_MOVE, ILLEGAL_SAN],
			message: `move 2: "${ILLEGAL_SAN}" is not a legal SAN move here`
		}
	];

	it.each(LINE_ERROR_CASES)("reports $name", ({ line, message }) => {
		// GIVEN
		const testSubject = issuesForStep;

		// WHEN
		const result = testSubject({ line });

		// THEN
		expect(result).toEqual([stepIssue(message)]);
	});

	it("reports alternatives on an opponent move", () => {
		// GIVEN
		const testSubject = issuesForStep;

		// WHEN
		const result = testSubject({ line: [VALID_MOVE, [REPLY_MOVE]] });

		// THEN
		expect(result).toEqual([stepIssue("move 2: alternatives are only allowed on a learner move")]);
	});

	it("reports alternatives on a learner move that is not the final move", () => {
		// GIVEN
		const testSubject = issuesForStep;

		// WHEN
		const result = testSubject({ line: [[VALID_MOVE], REPLY_MOVE] });

		// THEN
		expect(result).toEqual([stepIssue("move 1: alternatives are only allowed on the final move")]);
	});

	it("reports empty alternatives", () => {
		// GIVEN
		const testSubject = issuesForStep;

		// WHEN
		const result = testSubject({ line: [[]] });

		// THEN
		expect(result).toEqual([stepIssue("move 1: alternatives must not be empty")]);
	});

	it("reports each blank or illegal alternative", () => {
		// GIVEN
		const testSubject = issuesForStep;

		// WHEN
		const result = testSubject({ line: [[BLANK, ILLEGAL_SAN, VALID_MOVE]] });

		// THEN
		expect(result).toEqual([
			stepIssue("move 1: move must not be empty"),
			stepIssue(`move 1: "${ILLEGAL_SAN}" is not a legal SAN move here`)
		]);
	});

	it("accepts legal alternatives on the first learner move", () => {
		// GIVEN
		const testSubject = issuesForStep;

		// WHEN
		const result = testSubject({ line: [[VALID_MOVE, ALTERNATIVE_MOVE]] });

		// THEN
		expect(result).toEqual([]);
	});

	it("accepts legal alternatives on the final learner move after replies", () => {
		// GIVEN
		const testSubject = issuesForStep;

		// WHEN
		const result = testSubject({
			line: [VALID_MOVE, REPLY_MOVE, [LATER_LEARNER_MOVE, LATER_ALTERNATIVE_MOVE]]
		});

		// THEN
		expect(result).toEqual([]);
	});
});

describe("validateLessons", () => {
	it("returns no issues for valid lessons with unique ids", () => {
		// GIVEN
		const lessons = makeLessons();
		const testSubject = validateLessons;

		// WHEN
		const result = testSubject(lessons);

		// THEN
		expect(result).toEqual([]);
	});

	it("reports a blank lesson id", () => {
		// GIVEN
		const lessons = makeLessons({ id: BLANK });
		const testSubject = validateLessons;

		// WHEN
		const result = testSubject(lessons);

		// THEN
		expect(result).toEqual([lessonIssue("lesson id must not be empty", BLANK)]);
	});

	it("reports a duplicated lesson id", () => {
		// GIVEN
		const lessons = [makeLesson(), makeLesson()];
		const testSubject = validateLessons;

		// WHEN
		const result = testSubject(lessons);

		// THEN
		expect(result).toEqual([lessonIssue(`lesson id "${VALID_ID}" is duplicated`)]);
	});

	it("includes the issues found inside each lesson", () => {
		// GIVEN
		const lessons = makeLessons({ title: BLANK });
		const testSubject = validateLessons;

		// WHEN
		const result = testSubject(lessons);

		// THEN
		expect(result).toEqual([lessonIssue("title must not be empty")]);
	});
});
