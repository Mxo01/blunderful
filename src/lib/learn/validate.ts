import { Chess, type Square } from "chess.js";
import { arrowsFromPosition } from "./arrows";
import { PIECES, type Lesson, type LessonIssue, type LessonMove, type LessonStep } from "./types";

// Learner moves sit at even indexes; opponent replies sit at odd indexes.
const LEARNER_MOVE_PARITY = 0;

const SQUARE_PATTERN = /^[a-h][1-8]$/;

function isBlank(value: string): boolean {
	return value.trim().length === 0;
}

function isSquare(value: string): value is Square {
	return SQUARE_PATTERN.test(value);
}

function isLearnerTurn(index: number): boolean {
	return index % 2 === LEARNER_MOVE_PARITY;
}

function isAlternatives(move: LessonMove): move is readonly string[] {
	return Array.isArray(move);
}

function validateLine(
	step: LessonStep,
	chess: Chess,
	add: (message: string) => void
): Set<string>[] {
	const learnerPositions: Set<string>[] = [];
	const lastIndex = step.line.length - 1;

	for (let index = 0; index < step.line.length; index += 1) {
		const entry = step.line[index]!;
		const label = `move ${index + 1}`;
		// moves() returns canonical SAN, so membership enforces legality and spelling together.
		const legal = new Set(chess.moves());
		if (isLearnerTurn(index)) learnerPositions.push(legal);

		if (isAlternatives(entry)) {
			if (!isLearnerTurn(index)) {
				add(`${label}: alternatives are only allowed on a learner move`);
				break;
			}
			if (index !== lastIndex) {
				add(`${label}: alternatives are only allowed on the final move`);
				break;
			}
			if (entry.length === 0) {
				add(`${label}: alternatives must not be empty`);
				break;
			}
			for (const alternative of entry) {
				if (isBlank(alternative)) add(`${label}: move must not be empty`);
				else if (!legal.has(alternative)) {
					add(`${label}: "${alternative}" is not a legal SAN move here`);
				}
			}
			break;
		}

		if (isBlank(entry)) {
			add(`${label}: move must not be empty`);
			break;
		}
		if (!legal.has(entry)) {
			add(`${label}: "${entry}" is not a legal SAN move here`);
			break;
		}
		chess.move(entry);
	}

	return learnerPositions;
}

function validateMovesFrom(step: LessonStep, chess: Chess, add: (message: string) => void): void {
	const movesFrom = step.movesFrom;
	if (movesFrom === undefined) return;
	if (!isSquare(movesFrom)) {
		add(`movesFrom "${movesFrom}" must be a board square like e2`);
		return;
	}
	const piece = chess.get(movesFrom);
	if (!piece || piece.color !== chess.turn()) {
		add(`movesFrom "${movesFrom}" must hold a piece of the side to move`);
		return;
	}
	// Called before validateLine plays the line, so the fen is still the step's start position.
	if (arrowsFromPosition(step.fen, movesFrom).length === 0) {
		add(`movesFrom "${movesFrom}" must have at least one legal move arrow`);
	}
}

function validateStep(
	lessonId: string,
	step: LessonStep,
	stepIndex: number,
	issues: LessonIssue[]
): void {
	const add = (message: string) => {
		issues.push({ lessonId, stepIndex, message });
	};

	if (isBlank(step.prompt)) add("prompt must not be empty");
	if (isBlank(step.success)) add("success must not be empty");

	for (const hint of step.hints ?? []) {
		if (isBlank(hint)) add("hint must not be empty");
	}

	const wrongEntries = Object.entries(step.wrong ?? {});
	for (const [key, value] of wrongEntries) {
		if (isBlank(key)) add("wrong move key must not be empty");
		if (isBlank(value)) add(`wrong explanation for "${key}" must not be empty`);
	}

	let chess: Chess;
	try {
		chess = new Chess(step.fen);
	} catch {
		add("fen is not a valid chess position");
		return;
	}

	validateMovesFrom(step, chess, add);
	const learnerPositions = validateLine(step, chess, add);
	const learnerMoves = new Set<string>();
	for (const legal of learnerPositions) {
		for (const move of legal) learnerMoves.add(move);
	}

	for (const [key] of wrongEntries) {
		if (!isBlank(key) && !learnerMoves.has(key)) {
			add(`wrong move "${key}" is not legal at any learner position`);
		}
	}
}

export function validateLesson(lesson: Lesson): LessonIssue[] {
	const issues: LessonIssue[] = [];

	if (isBlank(lesson.title)) {
		issues.push({ lessonId: lesson.id, stepIndex: null, message: "title must not be empty" });
	}
	if (isBlank(lesson.summary)) {
		issues.push({ lessonId: lesson.id, stepIndex: null, message: "summary must not be empty" });
	}
	if (lesson.piece !== undefined && !PIECES.includes(lesson.piece)) {
		issues.push({
			lessonId: lesson.id,
			stepIndex: null,
			message: `piece "${lesson.piece}" is not a known piece`
		});
	}

	lesson.steps.forEach((step, stepIndex) => {
		validateStep(lesson.id, step, stepIndex, issues);
	});

	return issues;
}

export function validateLessons(lessons: readonly Lesson[]): LessonIssue[] {
	const issues: LessonIssue[] = [];
	const seenIds = new Set<string>();

	for (const lesson of lessons) {
		if (isBlank(lesson.id)) {
			issues.push({
				lessonId: lesson.id,
				stepIndex: null,
				message: "lesson id must not be empty"
			});
		} else if (seenIds.has(lesson.id)) {
			issues.push({
				lessonId: lesson.id,
				stepIndex: null,
				message: `lesson id "${lesson.id}" is duplicated`
			});
		}
		seenIds.add(lesson.id);
		issues.push(...validateLesson(lesson));
	}

	return issues;
}
