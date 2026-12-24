import { afterEach, describe, expect, it, vi } from "vite-plus/test";
import {
	DAILY_PUZZLE_STORAGE_KEY,
	DAILY_PUZZLE_URL,
	dayKey,
	fetchDailyPuzzle,
	formatSolveTime,
	parseDailyPuzzle,
	readDailyPuzzleSolve,
	writeDailyPuzzleSolve,
	type DailyPuzzle
} from "./daily-puzzle";

const START_FEN = "rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1";
const BLACK_TO_MOVE_FEN = "rnbqkbnr/pppppppp/8/8/4P3/8/PPPP1PPP/RNBQKBNR b KQkq - 0 1";
const PROMOTION_FEN = "8/4P3/k7/8/8/8/8/7K w - - 0 1";
const INVALID_FEN = "not a fen";

const PUZZLE_ID = "daily-123";
const RATING = 1500;
const PLAYS = 4200;
const ACCEPT_HEADER = { Accept: "application/json" };
const MOCK_FAILURE = "storage denied";

const DAY = "2026-01-05";
const OTHER_DAY = "2026-01-04";

interface FixturePuzzleFields {
	id: unknown;
	rating: unknown;
	plays: unknown;
	fen: unknown;
	solution: unknown;
	lastMove: unknown;
}

function lichessPayload(overrides: Partial<FixturePuzzleFields> = {}): unknown {
	const fields: FixturePuzzleFields = {
		id: PUZZLE_ID,
		rating: RATING,
		plays: PLAYS,
		fen: BLACK_TO_MOVE_FEN,
		solution: ["e7e5", "g1f3"],
		lastMove: "e2e4",
		...overrides
	};
	return { puzzle: fields };
}

function jsonResponse(payload: unknown, ok = true): Response {
	return {
		ok,
		json: () => Promise.resolve(payload)
	} as unknown as Response;
}

function seedSolve(value: unknown): void {
	localStorage.setItem(DAILY_PUZZLE_STORAGE_KEY, JSON.stringify(value));
}

function readStoredSolve(): unknown {
	return JSON.parse(localStorage.getItem(DAILY_PUZZLE_STORAGE_KEY) ?? "null");
}

const EXPECTED_PUZZLE: DailyPuzzle = {
	id: PUZZLE_ID,
	rating: RATING,
	plays: PLAYS,
	fen: BLACK_TO_MOVE_FEN,
	sideToMove: "b",
	lastMove: { from: "e2", to: "e4" },
	solution: [
		{ from: "e7", to: "e5", promotion: undefined, uci: "e7e5", san: "e5" },
		{ from: "g1", to: "f3", promotion: undefined, uci: "g1f3", san: "Nf3" }
	]
};

const INVALID_PAYLOADS: readonly { name: string; payload: unknown }[] = [
	{ name: "a null payload", payload: null },
	{ name: "an array payload", payload: [] },
	{ name: "a string payload", payload: "{}" },
	{ name: "a payload without puzzle", payload: {} },
	{ name: "a null puzzle", payload: { puzzle: null } },
	{ name: "an array puzzle", payload: { puzzle: [] } },
	{ name: "a non-string id", payload: lichessPayload({ id: 7 }) },
	{ name: "an empty id", payload: lichessPayload({ id: "" }) },
	{ name: "a negative rating", payload: lichessPayload({ rating: -1 }) },
	{ name: "an infinite rating", payload: lichessPayload({ rating: Number.POSITIVE_INFINITY }) },
	{ name: "a string rating", payload: lichessPayload({ rating: "1500" }) },
	{ name: "a negative plays count", payload: lichessPayload({ plays: -1 }) },
	{ name: "a missing plays count", payload: lichessPayload({ plays: undefined }) },
	{ name: "a non-string fen", payload: lichessPayload({ fen: 5 }) },
	{ name: "an empty fen", payload: lichessPayload({ fen: "" }) },
	{ name: "an unparsable fen", payload: lichessPayload({ fen: INVALID_FEN }) },
	{ name: "a non-array solution", payload: lichessPayload({ solution: "e7e5" }) },
	{ name: "an empty solution", payload: lichessPayload({ solution: [] }) },
	{ name: "a non-string solution entry", payload: lichessPayload({ solution: [7] }) },
	{ name: "a malformed solution entry", payload: lichessPayload({ solution: ["e7e9"] }) },
	{ name: "an illegal solution move", payload: lichessPayload({ solution: ["e2e4"] }) }
];

const INVALID_SOLVE_ENTRIES: readonly { name: string; entry: unknown }[] = [
	{ name: "a non-object entry", entry: 5 },
	{ name: "an unsolved entry", entry: { solved: false, elapsedSeconds: 5 } },
	{ name: "a solved entry with a string flag", entry: { solved: "yes", elapsedSeconds: 5 } },
	{ name: "a solved entry without elapsed", entry: { solved: true } },
	{ name: "a solved entry with a string elapsed", entry: { solved: true, elapsedSeconds: "5" } },
	{ name: "a solved entry with a negative elapsed", entry: { solved: true, elapsedSeconds: -1 } }
];

const SOLVE_TIME_CASES: readonly { name: string; elapsed: number; expected: string }[] = [
	{ name: "zero", elapsed: 0, expected: "0s" },
	{ name: "under a minute", elapsed: 49, expected: "49s" },
	{ name: "rounding down to the last second", elapsed: 59.4, expected: "59s" },
	{ name: "exactly one minute", elapsed: 60, expected: "1m 00s" },
	{ name: "minutes with padded seconds", elapsed: 65, expected: "1m 05s" },
	{ name: "several minutes", elapsed: 125, expected: "2m 05s" },
	{ name: "a negative value", elapsed: -5, expected: "0s" },
	{ name: "NaN", elapsed: Number.NaN, expected: "0s" },
	{ name: "infinity", elapsed: Number.POSITIVE_INFINITY, expected: "0s" }
];

afterEach(() => {
	vi.unstubAllGlobals();
});

describe("parseDailyPuzzle", () => {
	it("parses a valid payload with its replayed solution and last move", () => {
		// GIVEN
		const testSubject = parseDailyPuzzle;

		// WHEN
		const result = testSubject(lichessPayload());

		// THEN
		expect(result).toEqual(EXPECTED_PUZZLE);
	});

	it("parses a white-to-move payload with a promotion and no last move", () => {
		// GIVEN
		const payload = lichessPayload({
			fen: START_FEN,
			solution: ["e2e4"],
			lastMove: null
		});
		const testSubject = parseDailyPuzzle;

		// WHEN
		const result = testSubject(payload);

		// THEN
		expect(result).toEqual({
			id: PUZZLE_ID,
			rating: RATING,
			plays: PLAYS,
			fen: START_FEN,
			sideToMove: "w",
			lastMove: null,
			solution: [{ from: "e2", to: "e4", promotion: undefined, uci: "e2e4", san: "e4" }]
		});

		// WHEN the solution promotes
		const promotion = testSubject(
			lichessPayload({ fen: PROMOTION_FEN, solution: ["e7e8q"], lastMove: null })
		);

		// THEN the promotion letter is parsed and the SAN is replayed
		expect(promotion?.solution).toEqual([
			{ from: "e7", to: "e8", promotion: "q", uci: "e7e8q", san: "e8=Q" }
		]);
	});

	it("accepts zero rating and plays counts", () => {
		// GIVEN
		const testSubject = parseDailyPuzzle;

		// WHEN
		const result = testSubject(lichessPayload({ rating: 0, plays: 0 }));

		// THEN
		expect(result?.rating).toBe(0);
		expect(result?.plays).toBe(0);
	});

	it.each(INVALID_PAYLOADS)("returns null for $name", ({ payload }) => {
		// GIVEN
		const testSubject = parseDailyPuzzle;

		// WHEN
		const result = testSubject(payload);

		// THEN
		expect(result).toBeNull();
	});

	it.each([
		{ name: "a non-string last move", lastMove: 5 },
		{ name: "a malformed last move", lastMove: "e2e9" },
		{ name: "an overlong last move", lastMove: "e2e4x" }
	])("drops $name", ({ lastMove }) => {
		// GIVEN
		const testSubject = parseDailyPuzzle;

		// WHEN
		const result = testSubject(lichessPayload({ lastMove }));

		// THEN
		expect(result?.lastMove).toBeNull();
	});
});

describe("fetchDailyPuzzle", () => {
	it("fetches and parses today's puzzle", async () => {
		// GIVEN
		const signal = new AbortController().signal;
		const fetchMock = vi.fn<typeof fetch>().mockResolvedValue(jsonResponse(lichessPayload()));
		vi.stubGlobal("fetch", fetchMock);
		const testSubject = fetchDailyPuzzle;

		// WHEN
		const result = await testSubject(signal);

		// THEN
		expect(result).toEqual({ status: "ready", puzzle: EXPECTED_PUZZLE });
		expect(fetchMock).toHaveBeenCalledWith(DAILY_PUZZLE_URL, {
			signal,
			headers: ACCEPT_HEADER
		});
	});

	it("reports a network error for a non-ok response", async () => {
		// GIVEN
		const json = vi.fn<() => Promise<unknown>>();
		const fetchMock = vi.fn<typeof fetch>().mockResolvedValue({
			ok: false,
			json
		} as unknown as Response);
		vi.stubGlobal("fetch", fetchMock);
		const testSubject = fetchDailyPuzzle;

		// WHEN
		const result = await testSubject();

		// THEN
		expect(result).toEqual({ status: "error", reason: "network" });
		expect(json).not.toHaveBeenCalled();
	});

	it("reports a network error when the request rejects", async () => {
		// GIVEN
		const fetchMock = vi.fn<typeof fetch>().mockRejectedValue(new Error("offline"));
		vi.stubGlobal("fetch", fetchMock);
		const testSubject = fetchDailyPuzzle;

		// WHEN
		const result = await testSubject();

		// THEN
		expect(result).toEqual({ status: "error", reason: "network" });
	});

	it("reports a network error when the body cannot be read", async () => {
		// GIVEN
		const fetchMock = vi.fn<typeof fetch>().mockResolvedValue({
			ok: true,
			json: () => Promise.reject(new Error("bad body"))
		} as unknown as Response);
		vi.stubGlobal("fetch", fetchMock);
		const testSubject = fetchDailyPuzzle;

		// WHEN
		const result = await testSubject();

		// THEN
		expect(result).toEqual({ status: "error", reason: "network" });
	});

	it("reports a network error when fetch is unavailable", async () => {
		// GIVEN
		vi.stubGlobal("fetch", undefined);
		const testSubject = fetchDailyPuzzle;

		// WHEN
		const result = await testSubject();

		// THEN
		expect(result).toEqual({ status: "error", reason: "network" });
	});

	it("reports an invalid payload error for a readable response that fails validation", async () => {
		// GIVEN
		const fetchMock = vi.fn<typeof fetch>().mockResolvedValue(jsonResponse({ puzzle: null }));
		vi.stubGlobal("fetch", fetchMock);
		const testSubject = fetchDailyPuzzle;

		// WHEN
		const result = await testSubject();

		// THEN
		expect(result).toEqual({ status: "error", reason: "invalid" });
	});

	it("reports a network error when the request is aborted", async () => {
		// GIVEN
		const controller = new AbortController();
		const fetchMock = vi.fn<typeof fetch>().mockImplementation((_input, init) => {
			return new Promise<Response>((_resolve, reject) => {
				init?.signal?.addEventListener("abort", () => {
					reject(new Error("aborted"));
				});
			});
		});
		vi.stubGlobal("fetch", fetchMock);
		const testSubject = fetchDailyPuzzle;

		// WHEN
		const pending = testSubject(controller.signal);
		controller.abort();
		const result = await pending;

		// THEN
		expect(result).toEqual({ status: "error", reason: "network" });
		expect(fetchMock).toHaveBeenCalledWith(DAILY_PUZZLE_URL, {
			signal: controller.signal,
			headers: ACCEPT_HEADER
		});
	});
});

describe("dayKey", () => {
	it("formats a local date with padded month and day", () => {
		// GIVEN
		const testSubject = dayKey;

		// WHEN
		const result = testSubject(new Date(2026, 0, 5));

		// THEN
		expect(result).toBe("2026-01-05");
	});

	it("defaults to today", () => {
		// GIVEN
		vi.useFakeTimers();
		vi.setSystemTime(new Date(2026, 11, 24, 10, 30));
		const testSubject = dayKey;

		// WHEN
		const result = testSubject();

		// THEN
		expect(result).toBe("2026-12-24");
	});
});

describe("readDailyPuzzleSolve", () => {
	it("returns null when nothing is stored", () => {
		// GIVEN
		const testSubject = readDailyPuzzleSolve;

		// WHEN
		const result = testSubject(DAY);

		// THEN
		expect(result).toBeNull();
	});

	it.each([
		{ name: "an empty string", raw: "" },
		{ name: "corrupt json", raw: "{not json" },
		{ name: "a null document", raw: "null" },
		{ name: "an array document", raw: "[]" },
		{ name: "an object without the day", raw: "{}" }
	])("returns null for $name", ({ raw }) => {
		// GIVEN
		localStorage.setItem(DAILY_PUZZLE_STORAGE_KEY, raw);
		const testSubject = readDailyPuzzleSolve;

		// WHEN
		const result = testSubject(DAY);

		// THEN
		expect(result).toBeNull();
	});

	it.each(INVALID_SOLVE_ENTRIES)("returns null for $name", ({ entry }) => {
		// GIVEN
		seedSolve({ [DAY]: entry });
		const testSubject = readDailyPuzzleSolve;

		// WHEN
		const result = testSubject(DAY);

		// THEN
		expect(result).toBeNull();
	});

	it("returns the rounded elapsed seconds for a solved day", () => {
		// GIVEN
		seedSolve({ [DAY]: { solved: true, elapsedSeconds: 12.6 } });
		const testSubject = readDailyPuzzleSolve;

		// WHEN
		const result = testSubject(DAY);

		// THEN
		expect(result).toEqual({ solved: true, elapsedSeconds: 13 });
	});

	it("returns null when storage refuses to be read", () => {
		// GIVEN
		const getItem = vi.spyOn(localStorage, "getItem").mockImplementation(() => {
			throw new Error(MOCK_FAILURE);
		});
		const testSubject = readDailyPuzzleSolve;

		// WHEN
		const result = testSubject(DAY);

		// THEN
		expect(result).toBeNull();
		getItem.mockRestore();
	});
});

describe("writeDailyPuzzleSolve", () => {
	it("stores the rounded elapsed seconds under today's key", () => {
		// GIVEN
		const testSubject = writeDailyPuzzleSolve;

		// WHEN
		testSubject(DAY, 7.6);

		// THEN
		expect(readStoredSolve()).toEqual({ [DAY]: { solved: true, elapsedSeconds: 8 } });
	});

	it("keeps solves stored for other days", () => {
		// GIVEN
		seedSolve({ [OTHER_DAY]: { solved: true, elapsedSeconds: 30 } });
		const testSubject = writeDailyPuzzleSolve;

		// WHEN
		testSubject(DAY, 5);

		// THEN
		expect(readStoredSolve()).toEqual({
			[OTHER_DAY]: { solved: true, elapsedSeconds: 30 },
			[DAY]: { solved: true, elapsedSeconds: 5 }
		});
	});

	it.each([
		{ name: "a negative value", elapsed: -3, expected: 0 },
		{ name: "NaN", elapsed: Number.NaN, expected: 0 },
		{ name: "infinity", elapsed: Number.POSITIVE_INFINITY, expected: 0 }
	])("clamps $name to $expected", ({ elapsed, expected }) => {
		// GIVEN
		const testSubject = writeDailyPuzzleSolve;

		// WHEN
		testSubject(DAY, elapsed);

		// THEN
		expect(readStoredSolve()).toEqual({ [DAY]: { solved: true, elapsedSeconds: expected } });
	});

	it("replaces corrupt stored solves", () => {
		// GIVEN
		localStorage.setItem(DAILY_PUZZLE_STORAGE_KEY, "{not json");
		const testSubject = writeDailyPuzzleSolve;

		// WHEN
		testSubject(DAY, 5);

		// THEN
		expect(readStoredSolve()).toEqual({ [DAY]: { solved: true, elapsedSeconds: 5 } });
	});

	it("stays silent when storage refuses to be written", () => {
		// GIVEN
		const setItem = vi.spyOn(localStorage, "setItem").mockImplementation(() => {
			throw new Error(MOCK_FAILURE);
		});
		const testSubject = writeDailyPuzzleSolve;

		// WHEN
		const act = () => testSubject(DAY, 5);

		// THEN
		expect(act).not.toThrow();
		expect(setItem).toHaveBeenCalled();
		setItem.mockRestore();
	});
});

describe("formatSolveTime", () => {
	it.each(SOLVE_TIME_CASES)("formats $name as $expected", ({ elapsed, expected }) => {
		// GIVEN
		const testSubject = formatSolveTime;

		// WHEN
		const result = testSubject(elapsed);

		// THEN
		expect(result).toBe(expected);
	});
});
