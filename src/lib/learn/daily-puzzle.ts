import { Chess, type Square } from "chess.js";

export const DAILY_PUZZLE_URL = "https://lichess.org/api/puzzle/daily";
export const DAILY_PUZZLE_STORAGE_KEY = "blunderful:v1:daily-puzzle";

const UCI_MOVE_PATTERN = /^([a-h][1-8])([a-h][1-8])([qrbn])?$/;
const LAST_MOVE_PATTERN = /^([a-h][1-8])([a-h][1-8])$/;
const SECONDS_PER_MINUTE = 60;
const PROMOTIONS = ["q", "r", "b", "n"] as const;

export type PromotionPiece = (typeof PROMOTIONS)[number];
export type PieceColor = "w" | "b";

export interface DailyPuzzleMove {
	from: Square;
	to: Square;
	promotion?: PromotionPiece;
	/** The move in UCI, as Lichess sends it in `puzzle.solution`. */
	uci: string;
	san: string;
}

export interface DailyPuzzleLastMove {
	from: Square;
	to: Square;
}

export interface DailyPuzzle {
	id: string;
	rating: number;
	plays: number;
	/** Position after the opponent's last move; the solver plays from here. */
	fen: string;
	sideToMove: PieceColor;
	lastMove: DailyPuzzleLastMove | null;
	solution: readonly DailyPuzzleMove[];
}

export type DailyPuzzleFailure = "network" | "invalid";

export type DailyPuzzleFetchResult =
	| { status: "ready"; puzzle: DailyPuzzle }
	| { status: "error"; reason: DailyPuzzleFailure };

export interface DailyPuzzleSolve {
	solved: true;
	elapsedSeconds: number;
}

function isRecord(value: unknown): value is Record<string, unknown> {
	return typeof value === "object" && value !== null && !Array.isArray(value);
}

function isNonNegativeNumber(value: unknown): value is number {
	return typeof value === "number" && Number.isFinite(value) && value >= 0;
}

function parsePromotion(value: string | undefined): PromotionPiece | undefined {
	return PROMOTIONS.find((promotion) => promotion === value);
}

function parseLastMove(value: unknown): DailyPuzzleLastMove | null {
	if (typeof value !== "string") return null;
	const match = LAST_MOVE_PATTERN.exec(value);
	if (!match) return null;
	return { from: match[1] as Square, to: match[2] as Square };
}

/** Validates Lichess's daily puzzle payload; null when anything needed is off. */
export function parseDailyPuzzle(payload: unknown): DailyPuzzle | null {
	const root = isRecord(payload) ? payload : null;
	const rawPuzzle = root && isRecord(root.puzzle) ? root.puzzle : null;
	if (!rawPuzzle) return null;

	const { id, rating, plays, solution, fen, lastMove } = rawPuzzle;
	if (typeof id !== "string" || id.length === 0) return null;
	if (!isNonNegativeNumber(rating) || !isNonNegativeNumber(plays)) return null;
	if (typeof fen !== "string" || fen.length === 0) return null;
	if (!Array.isArray(solution) || solution.length === 0) return null;

	let start: Chess;
	try {
		start = new Chess(fen);
	} catch {
		return null;
	}

	const replay = new Chess(fen);
	const moves: DailyPuzzleMove[] = [];
	for (const entry of solution) {
		if (typeof entry !== "string") return null;
		const match = UCI_MOVE_PATTERN.exec(entry);
		if (!match) return null;
		const from = match[1] as Square;
		const to = match[2] as Square;
		const promotion = parsePromotion(match[3]);
		try {
			const played = replay.move({ from, to, promotion });
			moves.push({ from, to, promotion, uci: entry, san: played.san });
		} catch {
			// The solution does not fit the position: do not hand out a broken puzzle.
			return null;
		}
	}

	return {
		id,
		rating,
		plays,
		fen,
		sideToMove: start.turn(),
		lastMove: parseLastMove(lastMove),
		solution: moves
	};
}

/** Fetches and validates today's puzzle; never throws. */
export async function fetchDailyPuzzle(signal?: AbortSignal): Promise<DailyPuzzleFetchResult> {
	if (typeof fetch !== "function") return { status: "error", reason: "network" };
	let payload: unknown;
	try {
		const response = await fetch(DAILY_PUZZLE_URL, {
			signal,
			headers: { Accept: "application/json" }
		});
		if (!response.ok) return { status: "error", reason: "network" };
		payload = await response.json();
	} catch {
		return { status: "error", reason: "network" };
	}
	const puzzle = parseDailyPuzzle(payload);
	return puzzle ? { status: "ready", puzzle } : { status: "error", reason: "invalid" };
}

/** Local calendar day key, so "today" follows the learner's own clock. */
export function dayKey(date: Date = new Date()): string {
	const month = String(date.getMonth() + 1).padStart(2, "0");
	const dayOfMonth = String(date.getDate()).padStart(2, "0");
	return `${date.getFullYear()}-${month}-${dayOfMonth}`;
}

function readSolveMap(): Record<string, unknown> {
	try {
		const raw = localStorage.getItem(DAILY_PUZZLE_STORAGE_KEY);
		if (!raw) return {};
		const parsed: unknown = JSON.parse(raw);
		return isRecord(parsed) ? parsed : {};
	} catch {
		return {};
	}
}

export function readDailyPuzzleSolve(day: string): DailyPuzzleSolve | null {
	const entry = readSolveMap()[day];
	if (!isRecord(entry)) return null;
	if (entry.solved !== true) return null;
	if (!isNonNegativeNumber(entry.elapsedSeconds)) return null;
	return { solved: true, elapsedSeconds: Math.round(entry.elapsedSeconds) };
}

export function writeDailyPuzzleSolve(day: string, elapsedSeconds: number): void {
	const safeSeconds = Number.isFinite(elapsedSeconds) ? Math.max(0, Math.round(elapsedSeconds)) : 0;
	const next = { ...readSolveMap(), [day]: { solved: true, elapsedSeconds: safeSeconds } };
	try {
		localStorage.setItem(DAILY_PUZZLE_STORAGE_KEY, JSON.stringify(next));
	} catch {
		// Storage full or disabled: the puzzle still finishes, the solve just is not remembered.
	}
}

export function formatSolveTime(elapsedSeconds: number): string {
	const total = Number.isFinite(elapsedSeconds) ? Math.max(0, Math.round(elapsedSeconds)) : 0;
	if (total < SECONDS_PER_MINUTE) return `${total}s`;
	const minutes = Math.floor(total / SECONDS_PER_MINUTE);
	const seconds = total % SECONDS_PER_MINUTE;
	return `${minutes}m ${String(seconds).padStart(2, "0")}s`;
}
