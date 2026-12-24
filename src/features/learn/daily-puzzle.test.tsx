import { act, fireEvent } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import type { Square } from "chess.js";
import type { CSSProperties } from "react";
import type { Arrow, PieceDropHandlerArgs, SquareHandlerArgs } from "react-chessboard";
import { beforeEach, describe, expect, it, vi } from "vite-plus/test";
import {
	DAILY_PUZZLE_STORAGE_KEY,
	dayKey,
	readDailyPuzzleSolve,
	type DailyPuzzle,
	type DailyPuzzleFetchResult,
	type DailyPuzzleMove
} from "@/lib/learn/daily-puzzle";
import { playMoveSound } from "@/lib/learn/sound";
import { renderWithProviders } from "@/test/render";
import { DailyPuzzleSection } from "./daily-puzzle";

const BOARD_TEST_ID = "board-probe";
const AUTO_REPLY_DELAY_MS = 450;
const JUST_BEFORE_REPLY_MS = AUTO_REPLY_DELAY_MS - 1;
const MOUNT_NOW = 1_000_000;
const START_DELAY_MS = 30_000;
const REPLY_FILLER_MS = 2_000;
const FINAL_MOVE_MS = 4_000;
const PERSISTED_ELAPSED_SECONDS = 75;
const PERSISTED_ELAPSED_TEXT = "1m 15s";
const FILLER_ELAPSED_SECONDS = 6;

const CAPTURE_FEN = "7k/8/8/3p4/4P3/8/8/7K w - - 0 1";
const QUIET_ROOK_FEN = "k7/8/8/8/8/8/8/K6R w - - 0 1";
const AFTER_RH2_FEN = "k7/8/8/8/8/8/7R/K7 b - - 1 1";
const AFTER_KA7_FEN = "8/k7/8/8/8/8/7R/K7 w - - 2 2";
const ROOKS_FEN = "rr2k3/8/8/8/8/8/8/R3K3 w - - 0 1";
const AFTER_RXA8_FEN = "Rr2k3/8/8/8/8/8/8/4K3 b - - 0 1";
const PROMOTION_FEN = "3r3k/4P3/8/8/8/8/8/7K w - - 0 1";
const BLACK_KING_FEN = "k7/8/8/8/8/8/8/7K b - - 0 1";

const PUZZLE_ID = "daily-123";
const RATING = 1500;
const PLAYS = 4200;
const RATING_BADGE = "Rating 1500";
const PLAYS_BADGE = "4,200 plays";
const SECTION_HEADING = "Daily puzzle";
const LOADING_TEXT = "Loading today's puzzle…";
const ERROR_TITLE = "Today's puzzle is unavailable";
const NETWORK_ERROR_MESSAGE =
	"Could not reach Lichess to load today's puzzle. Check your connection.";
const INVALID_ERROR_MESSAGE = "Lichess returned a puzzle that could not be read. Try again later.";
const RETRY_LABEL = "Retry";
const START_LABEL = "Start puzzle";
const WRONG_MOVE_FEEDBACK = "That is not the puzzle's move. Try again.";
const ILLEGAL_MOVE_FEEDBACK = "That move is not legal.";
const SOLVED_HEADING = "Daily puzzle solved";
const CONTINUE_LABEL = "Continue to lessons";
const CONTINUE_HREF = "#basics";
const PLAYER_TEXT_WHITE = "You play White. Find the best move.";
const PLAYER_TEXT_BLACK = "You play Black. Find the best move.";

const BOARD_ORIENTATION_WHITE = "white";
const BOARD_ORIENTATION_BLACK = "black";
const SOUND_MOVE = "move";
const SOUND_CAPTURE = "capture";
const ESCAPE_KEY = "Escape";
const ENTER_KEY = "Enter";
const KEYDOWN_EVENT = "keydown";

const WHITE_PAWN_TYPE = "wP";
const WHITE_KING_TYPE = "wK";
const WHITE_ROOK_TYPE = "wR";
const BLACK_PAWN_TYPE = "bP";
const BLACK_KING_TYPE = "bK";
const BLACK_ROOK_TYPE = "bR";

const LAST_MOVE_ARROW_COLOR = "#eab308";
const MOVE_MARKER_COLOR = "rgba(0, 0, 0, 0.3)";
const SELECTED_SQUARE_STYLE: CSSProperties = {
	backgroundColor: "var(--board-highlight)"
};
const MOVE_DESTINATION_STYLE: CSSProperties = {
	backgroundImage: `radial-gradient(circle, ${MOVE_MARKER_COLOR} 0%, ${MOVE_MARKER_COLOR} 22%, transparent 23%)`
};
const CAPTURE_DESTINATION_STYLE: CSSProperties = {
	backgroundImage: `radial-gradient(circle, transparent 0%, transparent 68%, ${MOVE_MARKER_COLOR} 69%, ${MOVE_MARKER_COLOR} 80%, transparent 81%)`
};

interface BoardProbeOptions {
	position: string;
	boardOrientation: typeof BOARD_ORIENTATION_WHITE | typeof BOARD_ORIENTATION_BLACK;
	allowDragging: boolean;
	arrows: Arrow[];
	canDragPiece: (args: { piece: { pieceType: string } }) => boolean;
	onPieceDrop: (args: PieceDropHandlerArgs) => boolean;
	onSquareClick: (args: SquareHandlerArgs) => void;
	squareStyles: Record<string, CSSProperties>;
}

interface BoardProbeState {
	options: BoardProbeOptions | null;
}

type FetchOverride = (signal?: AbortSignal) => Promise<DailyPuzzleFetchResult>;

interface ModuleOverrides {
	fetchDailyPuzzle: FetchOverride | null;
}

const probe = vi.hoisted<BoardProbeState>(() => ({ options: null }));
const overrides = vi.hoisted<ModuleOverrides>(() => ({ fetchDailyPuzzle: null }));

vi.mock("react-chessboard", () => ({
	defaultPieces: {},
	Chessboard: (props: { options: BoardProbeOptions }) => {
		probe.options = props.options;
		return <div data-testid={BOARD_TEST_ID} />;
	}
}));

vi.mock("@/lib/learn/sound", () => ({
	playMoveSound: vi.fn<(kind: typeof SOUND_MOVE | typeof SOUND_CAPTURE) => void>()
}));

vi.mock("@/lib/learn/daily-puzzle", async (importOriginal) => {
	const actual = await importOriginal<typeof import("@/lib/learn/daily-puzzle")>();
	return {
		...actual,
		fetchDailyPuzzle: (signal?: AbortSignal) =>
			overrides.fetchDailyPuzzle
				? overrides.fetchDailyPuzzle(signal)
				: Promise.resolve<DailyPuzzleFetchResult>({ status: "error", reason: "network" })
	};
});

function makeMove(
	from: string,
	to: string,
	overridesMove: Partial<DailyPuzzleMove> = {}
): DailyPuzzleMove {
	return {
		from: from as Square,
		to: to as Square,
		uci: `${from}${to}`,
		san: `${from}${to}`,
		...overridesMove
	};
}

function makePuzzle(overridesPuzzle: Partial<DailyPuzzle> = {}): DailyPuzzle {
	return {
		id: PUZZLE_ID,
		rating: RATING,
		plays: PLAYS,
		fen: CAPTURE_FEN,
		sideToMove: "w",
		lastMove: null,
		solution: [makeMove("e4", "d5", { san: "exd5" })],
		...overridesPuzzle
	};
}

function capturePuzzle(overridesPuzzle: Partial<DailyPuzzle> = {}): DailyPuzzle {
	return makePuzzle({
		fen: CAPTURE_FEN,
		solution: [makeMove("e4", "d5", { san: "exd5" })],
		...overridesPuzzle
	});
}

function threeMovePuzzle(overridesPuzzle: Partial<DailyPuzzle> = {}): DailyPuzzle {
	return makePuzzle({
		fen: QUIET_ROOK_FEN,
		solution: [
			makeMove("h1", "h2", { san: "Rh2" }),
			makeMove("a8", "a7", { san: "Ka7" }),
			makeMove("h2", "h7", { san: "Rh7+" })
		],
		...overridesPuzzle
	});
}

function rooksPuzzle(overridesPuzzle: Partial<DailyPuzzle> = {}): DailyPuzzle {
	return makePuzzle({
		fen: ROOKS_FEN,
		solution: [makeMove("a1", "a8", { san: "Rxa8" }), makeMove("b8", "a8", { san: "Rxa8" })],
		...overridesPuzzle
	});
}

function promotionPuzzle(overridesPuzzle: Partial<DailyPuzzle> = {}): DailyPuzzle {
	return makePuzzle({
		fen: PROMOTION_FEN,
		solution: [makeMove("e7", "e8", { promotion: "q", uci: "e7e8q", san: "e8=Q" })],
		...overridesPuzzle
	});
}

function readyResult(puzzle: DailyPuzzle): DailyPuzzleFetchResult {
	return { status: "ready", puzzle };
}

function fetchReturning(result: DailyPuzzleFetchResult) {
	return vi.fn<FetchOverride>().mockResolvedValue(result);
}

function deferredFetch() {
	let resolve: (result: DailyPuzzleFetchResult) => void = () => {};
	const promise = new Promise<DailyPuzzleFetchResult>((done) => {
		resolve = done;
	});
	const mock = vi.fn<FetchOverride>().mockReturnValue(promise);
	return { mock, promise, resolve };
}

async function flushPromises() {
	await act(async () => {
		await Promise.resolve();
	});
}

function renderSection() {
	return renderWithProviders(<DailyPuzzleSection />, { route: "/learn" });
}

async function renderReady(puzzle: DailyPuzzle) {
	overrides.fetchDailyPuzzle = fetchReturning(readyResult(puzzle));
	const testSubject = renderSection();
	await flushPromises();
	return testSubject;
}

function boardOptions(): BoardProbeOptions {
	const options = probe.options;
	if (options === null) throw new Error("Board was not rendered.");
	return options;
}

function playDrop(sourceSquare: string, targetSquare: string | null, pieceType = WHITE_PAWN_TYPE) {
	let result = false;
	act(() => {
		result = boardOptions().onPieceDrop({
			piece: { isSparePiece: false, position: sourceSquare, pieceType },
			sourceSquare,
			targetSquare
		});
	});
	return result;
}

function playClick(square: string, pieceType: string | null = null) {
	act(() => {
		boardOptions().onSquareClick({
			piece: pieceType === null ? null : { pieceType },
			square
		});
	});
}

function clickStart(testSubject: ReturnType<typeof renderSection>) {
	fireEvent.click(testSubject.getByRole("button", { name: START_LABEL }));
}

function solvedText(formattedTime: string): string {
	return `You solved today's puzzle in ${formattedTime}. Come back tomorrow for a new one.`;
}

let now = MOUNT_NOW;

beforeEach(() => {
	probe.options = null;
	overrides.fetchDailyPuzzle = null;
	now = MOUNT_NOW;
	vi.spyOn(Date, "now").mockImplementation(() => now);
	vi.mocked(playMoveSound).mockClear();
});

describe("DailyPuzzleSection loading and errors", () => {
	it("shows the loading card while fetching, then renders the board and metadata", async () => {
		// GIVEN a pending fetch
		const deferred = deferredFetch();
		overrides.fetchDailyPuzzle = deferred.mock;
		const puzzle = rooksPuzzle({ lastMove: { from: "a7", to: "a8" } });

		// WHEN the section mounts
		const testSubject = renderSection();

		// THEN the loading card is shown while the request is in flight
		expect(testSubject.getByRole("heading", { name: SECTION_HEADING })).toBeInTheDocument();
		expect(testSubject.getByText(LOADING_TEXT)).toBeInTheDocument();
		expect(testSubject.queryByTestId(BOARD_TEST_ID)).toBeNull();
		expect(deferred.mock).toHaveBeenCalledTimes(1);

		// WHEN the request resolves
		await act(async () => {
			deferred.resolve(readyResult(puzzle));
			await Promise.resolve();
		});

		// THEN the board, badges and side-to-move prompt render
		expect(testSubject.queryByText(LOADING_TEXT)).toBeNull();
		expect(testSubject.getByTestId(BOARD_TEST_ID)).toBeInTheDocument();
		expect(boardOptions().position).toBe(ROOKS_FEN);
		expect(boardOptions().boardOrientation).toBe(BOARD_ORIENTATION_WHITE);
		expect(testSubject.getByText(RATING_BADGE)).toBeInTheDocument();
		expect(testSubject.getByText(PLAYS_BADGE)).toBeInTheDocument();
		expect(testSubject.getByText(PLAYER_TEXT_WHITE)).toBeInTheDocument();
		expect(testSubject.getByRole("button", { name: START_LABEL })).toBeInTheDocument();
	});

	it("renders the persisted solved state on mount without fetching", () => {
		// GIVEN a stored solve for today
		const today = dayKey();
		localStorage.setItem(
			DAILY_PUZZLE_STORAGE_KEY,
			JSON.stringify({
				[today]: { solved: true, elapsedSeconds: PERSISTED_ELAPSED_SECONDS }
			})
		);
		const fetchMock = fetchReturning(readyResult(capturePuzzle()));
		overrides.fetchDailyPuzzle = fetchMock;

		// WHEN the section mounts
		const testSubject = renderSection();

		// THEN the solved panel shows the stored time and never fetches
		expect(testSubject.getByRole("heading", { name: SOLVED_HEADING })).toBeInTheDocument();
		expect(testSubject.getByText(solvedText(PERSISTED_ELAPSED_TEXT))).toBeInTheDocument();
		expect(testSubject.getByRole("link", { name: CONTINUE_LABEL })).toHaveAttribute(
			"href",
			CONTINUE_HREF
		);
		expect(testSubject.queryByTestId(BOARD_TEST_ID)).toBeNull();
		expect(fetchMock).not.toHaveBeenCalled();
	});

	it("shows the network error card and retries through the loading state", async () => {
		// GIVEN a first fetch that fails on the network and a pending retry
		const user = userEvent.setup();
		const retry = deferredFetch();
		const fetchMock = vi
			.fn<FetchOverride>()
			.mockResolvedValueOnce({ status: "error", reason: "network" })
			.mockReturnValueOnce(retry.promise);
		overrides.fetchDailyPuzzle = fetchMock;
		const testSubject = renderSection();
		await flushPromises();

		// THEN the network error card explains the problem
		expect(testSubject.getByText(ERROR_TITLE)).toBeInTheDocument();
		expect(testSubject.getByText(NETWORK_ERROR_MESSAGE)).toBeInTheDocument();
		expect(testSubject.queryByText(INVALID_ERROR_MESSAGE)).toBeNull();

		// WHEN the learner retries
		const puzzle = capturePuzzle();
		await user.click(testSubject.getByRole("button", { name: RETRY_LABEL }));

		// THEN the loading card replaces the error while the second request runs
		expect(testSubject.getByText(LOADING_TEXT)).toBeInTheDocument();
		expect(testSubject.queryByText(ERROR_TITLE)).toBeNull();
		await act(async () => {
			retry.resolve(readyResult(puzzle));
			await Promise.resolve();
		});

		// THEN the puzzle renders after the retry succeeds
		expect(boardOptions().position).toBe(CAPTURE_FEN);
		expect(fetchMock).toHaveBeenCalledTimes(2);
	});

	it("shows the invalid payload error card", async () => {
		// GIVEN a fetch that reports an invalid payload
		overrides.fetchDailyPuzzle = fetchReturning({ status: "error", reason: "invalid" });

		// WHEN the section mounts
		const testSubject = renderSection();
		await flushPromises();

		// THEN the invalid payload message renders with a retry button
		expect(testSubject.getByText(ERROR_TITLE)).toBeInTheDocument();
		expect(testSubject.getByText(INVALID_ERROR_MESSAGE)).toBeInTheDocument();
		expect(testSubject.queryByText(NETWORK_ERROR_MESSAGE)).toBeNull();
		expect(testSubject.getByRole("button", { name: RETRY_LABEL })).toBeInTheDocument();
	});

	it("aborts the request and ignores the result after unmount", async () => {
		// GIVEN a pending fetch
		const deferred = deferredFetch();
		overrides.fetchDailyPuzzle = deferred.mock;
		const testSubject = renderSection();
		const signal = deferred.mock.mock.calls[0]?.[0];
		expect(signal).toBeInstanceOf(AbortSignal);
		expect(signal?.aborted).toBe(false);

		// WHEN the section unmounts before the request settles
		testSubject.unmount();

		// THEN the request is aborted and its result is ignored
		expect(signal?.aborted).toBe(true);
		await act(async () => {
			deferred.resolve(readyResult(capturePuzzle()));
			await Promise.resolve();
		});
		expect(probe.options).toBeNull();
	});
});

describe("DailyPuzzleSection start gate", () => {
	it("keeps the board non-interactive until Start and starts only once", async () => {
		// GIVEN a loaded puzzle with a last-move arrow
		vi.useFakeTimers({ toFake: ["setTimeout", "clearTimeout"] });
		const puzzle = rooksPuzzle({ lastMove: { from: "a7", to: "a8" } });
		const testSubject = await renderReady(puzzle);

		// THEN the board is locked, oriented to white and shows the last-move arrow
		expect(boardOptions().allowDragging).toBe(false);
		expect(boardOptions().boardOrientation).toBe(BOARD_ORIENTATION_WHITE);
		expect(boardOptions().arrows).toEqual([
			{ startSquare: "a7", endSquare: "a8", color: LAST_MOVE_ARROW_COLOR }
		]);
		expect(boardOptions().canDragPiece({ piece: { pieceType: WHITE_ROOK_TYPE } })).toBe(false);

		// WHEN the learner tries to click or drop before starting
		playClick("a1", WHITE_ROOK_TYPE);
		expect(boardOptions().squareStyles).toEqual({});
		expect(playDrop("a1", "a8", WHITE_ROOK_TYPE)).toBe(false);

		// THEN nothing moves, no sound plays and no timer advances the puzzle
		act(() => {
			vi.advanceTimersByTime(AUTO_REPLY_DELAY_MS * 4);
		});
		expect(boardOptions().position).toBe(ROOKS_FEN);
		expect(playMoveSound).not.toHaveBeenCalled();
		expect(testSubject.queryByRole("heading", { name: SOLVED_HEADING })).toBeNull();

		// WHEN the learner clicks Start
		clickStart(testSubject);

		// THEN the Start button disappears and the learner's pieces become draggable
		expect(testSubject.queryByRole("button", { name: START_LABEL })).toBeNull();
		expect(boardOptions().allowDragging).toBe(true);
		expect(boardOptions().canDragPiece({ piece: { pieceType: WHITE_ROOK_TYPE } })).toBe(true);
		expect(boardOptions().canDragPiece({ piece: { pieceType: BLACK_ROOK_TYPE } })).toBe(false);
		playClick("a1", WHITE_ROOK_TYPE);
		expect(boardOptions().squareStyles.a1).toEqual(SELECTED_SQUARE_STYLE);
	});

	it("orients the board for black and labels the learner color", async () => {
		// GIVEN a black-to-move puzzle with no last move
		const puzzle = makePuzzle({
			fen: BLACK_KING_FEN,
			sideToMove: "b",
			solution: [makeMove("a8", "b8", { san: "Kb8" })]
		});

		// WHEN it renders
		const testSubject = await renderReady(puzzle);

		// THEN the board is flipped, has no arrow and describes black
		expect(boardOptions().boardOrientation).toBe(BOARD_ORIENTATION_BLACK);
		expect(boardOptions().arrows).toEqual([]);
		expect(testSubject.getByText(PLAYER_TEXT_BLACK)).toBeInTheDocument();

		// WHEN the learner starts and selects the black king
		clickStart(testSubject);
		expect(boardOptions().canDragPiece({ piece: { pieceType: BLACK_KING_TYPE } })).toBe(true);
		expect(boardOptions().canDragPiece({ piece: { pieceType: WHITE_KING_TYPE } })).toBe(false);
		playClick("a8", BLACK_KING_TYPE);

		// THEN only black's destinations are marked
		expect(boardOptions().squareStyles).toEqual({
			a8: SELECTED_SQUARE_STYLE,
			a7: MOVE_DESTINATION_STYLE,
			b8: MOVE_DESTINATION_STYLE,
			b7: MOVE_DESTINATION_STYLE
		});
	});
});

describe("DailyPuzzleSection solving", () => {
	it("measures elapsed time from Start, plays the opponent reply and persists the solve", async () => {
		// GIVEN a three-move puzzle mounted well before Start
		vi.useFakeTimers({ toFake: ["setTimeout", "clearTimeout"] });
		const today = dayKey();
		now = MOUNT_NOW;
		const testSubject = await renderReady(threeMovePuzzle());
		now = MOUNT_NOW + START_DELAY_MS;
		clickStart(testSubject);

		// WHEN the learner plays the first move
		expect(playDrop("h1", "h2", WHITE_ROOK_TYPE)).toBe(true);

		// THEN the move plays, the arrow follows it and the board locks for the reply
		expect(playMoveSound).toHaveBeenLastCalledWith(SOUND_MOVE);
		expect(boardOptions().position).toBe(AFTER_RH2_FEN);
		expect(boardOptions().arrows).toEqual([
			{ startSquare: "h1", endSquare: "h2", color: LAST_MOVE_ARROW_COLOR }
		]);
		expect(boardOptions().allowDragging).toBe(false);
		expect(playDrop("h2", "h7", WHITE_ROOK_TYPE)).toBe(false);
		playClick("a1", WHITE_KING_TYPE);
		expect(boardOptions().squareStyles).toEqual({});

		// WHEN the opponent reply delay elapses
		now += REPLY_FILLER_MS;
		act(() => {
			vi.advanceTimersByTime(AUTO_REPLY_DELAY_MS);
		});

		// THEN the opponent's quiet reply lands and the board reopens for the learner
		expect(boardOptions().position).toBe(AFTER_KA7_FEN);
		expect(playMoveSound).toHaveBeenLastCalledWith(SOUND_MOVE);
		expect(playMoveSound).toHaveBeenCalledTimes(2);
		expect(boardOptions().arrows).toEqual([
			{ startSquare: "a8", endSquare: "a7", color: LAST_MOVE_ARROW_COLOR }
		]);
		expect(boardOptions().allowDragging).toBe(true);
		expect(testSubject.queryByRole("heading", { name: SOLVED_HEADING })).toBeNull();

		// WHEN the learner plays the final move
		now += FINAL_MOVE_MS;
		expect(playDrop("h2", "h7", WHITE_ROOK_TYPE)).toBe(true);

		// THEN the elapsed time counts from Start only and the solve is persisted
		expect(playMoveSound).toHaveBeenCalledTimes(3);
		expect(playMoveSound).toHaveBeenLastCalledWith(SOUND_MOVE);
		expect(testSubject.queryByTestId(BOARD_TEST_ID)).toBeNull();
		expect(testSubject.getByRole("heading", { name: SOLVED_HEADING })).toBeInTheDocument();
		expect(testSubject.getByText(solvedText(`${FILLER_ELAPSED_SECONDS}s`))).toBeInTheDocument();
		expect(readDailyPuzzleSolve(today)).toEqual({
			solved: true,
			elapsedSeconds: FILLER_ELAPSED_SECONDS
		});
		expect(JSON.parse(localStorage.getItem(DAILY_PUZZLE_STORAGE_KEY) ?? "null")).toEqual({
			[today]: { solved: true, elapsedSeconds: FILLER_ELAPSED_SECONDS }
		});
		expect(testSubject.getByRole("link", { name: CONTINUE_LABEL })).toHaveAttribute(
			"href",
			CONTINUE_HREF
		);
	});

	it("plays an opponent capture reply on a two-move puzzle and solves", async () => {
		// GIVEN a capture puzzle waiting on a recapture
		vi.useFakeTimers({ toFake: ["setTimeout", "clearTimeout"] });
		const fetchMock = fetchReturning(readyResult(rooksPuzzle()));
		overrides.fetchDailyPuzzle = fetchMock;
		const testSubject = renderSection();
		await flushPromises();
		clickStart(testSubject);

		// WHEN the learner captures
		expect(playDrop("a1", "a8", WHITE_ROOK_TYPE)).toBe(true);

		// THEN the capture sound plays and the board waits for black
		expect(playMoveSound).toHaveBeenLastCalledWith(SOUND_CAPTURE);
		expect(boardOptions().position).toBe(AFTER_RXA8_FEN);
		expect(boardOptions().allowDragging).toBe(false);
		expect(playDrop("a1", "a8", WHITE_ROOK_TYPE)).toBe(false);
		playClick("e1", WHITE_KING_TYPE);
		expect(boardOptions().squareStyles).toEqual({});

		// WHEN almost the whole delay passes
		act(() => {
			vi.advanceTimersByTime(JUST_BEFORE_REPLY_MS);
		});

		// THEN the reply has not landed yet
		expect(boardOptions().position).toBe(AFTER_RXA8_FEN);
		expect(playMoveSound).toHaveBeenCalledTimes(1);

		// WHEN the delay completes
		act(() => {
			vi.advanceTimersByTime(1);
		});

		// THEN the recapture plays and the puzzle is solved
		expect(playMoveSound).toHaveBeenLastCalledWith(SOUND_CAPTURE);
		expect(playMoveSound).toHaveBeenCalledTimes(2);
		expect(testSubject.getByRole("heading", { name: SOLVED_HEADING })).toBeInTheDocument();
		expect(readDailyPuzzleSolve(dayKey())).toEqual({ solved: true, elapsedSeconds: 0 });
		expect(fetchMock).toHaveBeenCalledTimes(1);
	});

	it("reports an illegal opponent reply without advancing the puzzle", async () => {
		// GIVEN a puzzle whose scripted reply cannot be replayed
		vi.useFakeTimers({ toFake: ["setTimeout", "clearTimeout"] });
		const puzzle = makePuzzle({
			fen: QUIET_ROOK_FEN,
			solution: [makeMove("h1", "h2", { san: "Rh2" }), makeMove("a8", "a7", { san: "Zz9" })]
		});
		const testSubject = await renderReady(puzzle);
		clickStart(testSubject);
		expect(playDrop("h1", "h2", WHITE_ROOK_TYPE)).toBe(true);

		// WHEN the reply delay elapses
		act(() => {
			vi.advanceTimersByTime(AUTO_REPLY_DELAY_MS);
		});

		// THEN the illegal-move feedback appears and the position stays put
		expect(testSubject.getByText(ILLEGAL_MOVE_FEEDBACK)).toBeInTheDocument();
		expect(boardOptions().position).toBe(AFTER_RH2_FEN);
		expect(playMoveSound).toHaveBeenCalledTimes(1);
		expect(boardOptions().allowDragging).toBe(false);
		expect(testSubject.queryByRole("heading", { name: SOLVED_HEADING })).toBeNull();
	});

	it("ignores a pending reply when the scripted entry is missing", async () => {
		// GIVEN a solution whose opponent entry is missing
		vi.useFakeTimers({ toFake: ["setTimeout", "clearTimeout"] });
		const sparse: DailyPuzzleMove[] = [makeMove("h1", "h2", { san: "Rh2" })];
		sparse.length = 2;
		const testSubject = await renderReady(makePuzzle({ fen: QUIET_ROOK_FEN, solution: sparse }));
		clickStart(testSubject);
		expect(playDrop("h1", "h2", WHITE_ROOK_TYPE)).toBe(true);

		// WHEN time passes
		act(() => {
			vi.advanceTimersByTime(AUTO_REPLY_DELAY_MS * 2);
		});

		// THEN nothing plays and the board stays locked waiting
		expect(boardOptions().position).toBe(AFTER_RH2_FEN);
		expect(playMoveSound).toHaveBeenCalledTimes(1);
		expect(boardOptions().allowDragging).toBe(false);
		expect(testSubject.queryByText(ILLEGAL_MOVE_FEEDBACK)).toBeNull();
	});

	it("ignores a pending reply once the section unmounts", async () => {
		// GIVEN a puzzle waiting on the opponent reply
		vi.useFakeTimers({ toFake: ["setTimeout", "clearTimeout"] });
		const testSubject = await renderReady(rooksPuzzle());
		clickStart(testSubject);
		expect(playDrop("a1", "a8", WHITE_ROOK_TYPE)).toBe(true);

		// WHEN the section unmounts before the delay and time passes
		testSubject.unmount();
		act(() => {
			vi.advanceTimersByTime(AUTO_REPLY_DELAY_MS * 2);
		});

		// THEN the reply never plays
		expect(playMoveSound).toHaveBeenCalledTimes(1);
	});

	it("rejects a move when the scripted entry has disappeared", async () => {
		// GIVEN a puzzle whose solution shrinks after rendering
		const moves: DailyPuzzleMove[] = [makeMove("h1", "h2", { san: "Rh2" })];
		const puzzle = {
			id: PUZZLE_ID,
			rating: RATING,
			plays: PLAYS,
			fen: QUIET_ROOK_FEN,
			sideToMove: "w",
			lastMove: null,
			get solution() {
				return moves;
			}
		} satisfies DailyPuzzle;
		const testSubject = await renderReady(puzzle);
		clickStart(testSubject);

		// WHEN the solution empties and the learner drops a move
		moves.length = 0;
		expect(playDrop("h1", "h2", WHITE_ROOK_TYPE)).toBe(false);

		// THEN no sound, feedback or movement happens
		expect(playMoveSound).not.toHaveBeenCalled();
		expect(testSubject.queryByText(WRONG_MOVE_FEEDBACK)).toBeNull();
		expect(testSubject.queryByText(ILLEGAL_MOVE_FEEDBACK)).toBeNull();
		expect(boardOptions().position).toBe(QUIET_ROOK_FEN);
	});
});

describe("DailyPuzzleSection moves and feedback", () => {
	it("reports illegal and wrong moves, then accepts the right one", async () => {
		// GIVEN a started capture puzzle
		const testSubject = await renderReady(capturePuzzle());
		clickStart(testSubject);

		// WHEN the drop has no target or the same square
		expect(playDrop("e4", null)).toBe(false);
		expect(playDrop("e4", "e4")).toBe(false);

		// THEN no feedback or sound appears
		expect(testSubject.queryByText(ILLEGAL_MOVE_FEEDBACK)).toBeNull();
		expect(testSubject.queryByText(WRONG_MOVE_FEEDBACK)).toBeNull();
		expect(playMoveSound).not.toHaveBeenCalled();

		// WHEN the learner attempts an illegal move
		expect(playDrop("e4", "e6")).toBe(false);

		// THEN the illegal-move feedback appears
		expect(testSubject.getByText(ILLEGAL_MOVE_FEEDBACK)).toBeInTheDocument();
		expect(boardOptions().position).toBe(CAPTURE_FEN);

		// WHEN the learner attempts a legal but wrong move
		expect(playDrop("e4", "e5")).toBe(false);

		// THEN the wrong-move feedback replaces it
		expect(testSubject.getByText(WRONG_MOVE_FEEDBACK)).toBeInTheDocument();
		expect(testSubject.queryByText(ILLEGAL_MOVE_FEEDBACK)).toBeNull();
		expect(boardOptions().position).toBe(CAPTURE_FEN);
		expect(playMoveSound).not.toHaveBeenCalled();

		// WHEN the learner clicks a wrong destination
		playClick("e4", WHITE_PAWN_TYPE);
		playClick("e5");
		expect(testSubject.getByText(WRONG_MOVE_FEEDBACK)).toBeInTheDocument();
		expect(boardOptions().squareStyles).toEqual({});

		// WHEN the learner plays the correct capture
		expect(playDrop("e4", "d5")).toBe(true);

		// THEN the capture plays, the feedback clears and the puzzle is solved
		expect(playMoveSound).toHaveBeenLastCalledWith(SOUND_CAPTURE);
		expect(testSubject.queryByText(WRONG_MOVE_FEEDBACK)).toBeNull();
		expect(testSubject.getByRole("heading", { name: SOLVED_HEADING })).toBeInTheDocument();
		expect(readDailyPuzzleSolve(dayKey())).toEqual({ solved: true, elapsedSeconds: 0 });
	});

	it("selects, marks and clears pieces by click and solves with a click capture", async () => {
		// GIVEN a started capture puzzle
		const testSubject = await renderReady(capturePuzzle());
		clickStart(testSubject);
		expect(boardOptions().squareStyles).toEqual({});

		// WHEN the learner selects the e4 pawn
		playClick("e4", WHITE_PAWN_TYPE);

		// THEN the pawn and its quiet and capture destinations are styled
		expect(boardOptions().squareStyles).toEqual({
			e4: SELECTED_SQUARE_STYLE,
			e5: MOVE_DESTINATION_STYLE,
			d5: CAPTURE_DESTINATION_STYLE
		});

		// WHEN the learner clicks the selected pawn again
		playClick("e4", WHITE_PAWN_TYPE);

		// THEN the selection clears
		expect(boardOptions().squareStyles).toEqual({});

		// WHEN the learner selects another own piece
		playClick("e4", WHITE_PAWN_TYPE);
		playClick("h1", WHITE_KING_TYPE);

		// THEN the selection switches to the king's destinations
		expect(boardOptions().squareStyles).toEqual({
			h1: SELECTED_SQUARE_STYLE,
			g1: MOVE_DESTINATION_STYLE,
			g2: MOVE_DESTINATION_STYLE,
			h2: MOVE_DESTINATION_STYLE
		});

		// WHEN the learner clicks an opponent piece that is not a destination
		playClick("h8", BLACK_KING_TYPE);

		// THEN the selection clears
		expect(boardOptions().squareStyles).toEqual({});

		// WHEN the learner clicks an empty square with nothing selected
		playClick("e6");

		// THEN nothing is selected
		expect(boardOptions().squareStyles).toEqual({});

		// WHEN the learner selects the pawn and clicks a non-destination square
		playClick("e4", WHITE_PAWN_TYPE);
		playClick("d3");

		// THEN the selection clears without a move
		expect(boardOptions().squareStyles).toEqual({});
		expect(playMoveSound).not.toHaveBeenCalled();

		// WHEN the learner selects the pawn and clicks the capture destination
		playClick("e4", WHITE_PAWN_TYPE);
		playClick("d5", BLACK_PAWN_TYPE);

		// THEN the capture plays and the puzzle solves
		expect(playMoveSound).toHaveBeenLastCalledWith(SOUND_CAPTURE);
		expect(testSubject.getByRole("heading", { name: SOLVED_HEADING })).toBeInTheDocument();
	});

	it("promotes by click and by drop while marking quiet and capture promotion squares", async () => {
		// GIVEN a started promotion puzzle
		const testSubject = await renderReady(promotionPuzzle());
		clickStart(testSubject);

		// WHEN the learner selects the pawn
		playClick("e7", WHITE_PAWN_TYPE);

		// THEN each promotion destination appears once with its own marker
		expect(boardOptions().squareStyles).toEqual({
			e7: SELECTED_SQUARE_STYLE,
			e8: MOVE_DESTINATION_STYLE,
			d8: CAPTURE_DESTINATION_STYLE
		});

		// WHEN the learner drops the pawn onto the promotion square
		expect(playDrop("e7", "e8", WHITE_PAWN_TYPE)).toBe(true);

		// THEN the pawn promotes to the expected queen and solves
		expect(playMoveSound).toHaveBeenLastCalledWith(SOUND_MOVE);
		expect(testSubject.getByRole("heading", { name: SOLVED_HEADING })).toBeInTheDocument();
	});

	it("clears the selection on Escape and removes the keydown listener", async () => {
		// GIVEN a started puzzle with a listener spy
		const removeSpy = vi.spyOn(window, "removeEventListener");
		const testSubject = await renderReady(capturePuzzle());
		clickStart(testSubject);

		// WHEN the learner selects a piece and presses another key
		playClick("e4", WHITE_PAWN_TYPE);
		fireEvent.keyDown(window, { key: ENTER_KEY });

		// THEN the selection stays
		expect(boardOptions().squareStyles.e4).toEqual(SELECTED_SQUARE_STYLE);

		// WHEN the learner switches pieces
		removeSpy.mockClear();
		playClick("h1", WHITE_KING_TYPE);

		// THEN the previous keydown listener is removed
		expect(removeSpy).toHaveBeenCalledWith(KEYDOWN_EVENT, expect.any(Function));

		// WHEN the learner presses Escape
		removeSpy.mockClear();
		fireEvent.keyDown(window, { key: ESCAPE_KEY });

		// THEN the selection clears and the listener is removed
		expect(boardOptions().squareStyles).toEqual({});
		expect(removeSpy).toHaveBeenCalledWith(KEYDOWN_EVENT, expect.any(Function));

		// WHEN a piece is selected and the section unmounts
		playClick("e4", WHITE_PAWN_TYPE);
		removeSpy.mockClear();
		testSubject.unmount();

		// THEN the listener is removed on unmount
		expect(removeSpy).toHaveBeenCalledWith(KEYDOWN_EVENT, expect.any(Function));
	});

	it("ignores clicks while a reply is pending and after solving", async () => {
		// GIVEN a two-move puzzle awaiting the opponent reply
		vi.useFakeTimers({ toFake: ["setTimeout", "clearTimeout"] });
		const testSubject = await renderReady(rooksPuzzle());
		clickStart(testSubject);
		expect(playDrop("a1", "a8", WHITE_ROOK_TYPE)).toBe(true);

		// WHEN the learner clicks during the reply pause
		playClick("e1", WHITE_KING_TYPE);

		// THEN nothing is selected
		expect(boardOptions().squareStyles).toEqual({});

		// WHEN the reply lands and solves the puzzle
		act(() => {
			vi.advanceTimersByTime(AUTO_REPLY_DELAY_MS);
		});

		// THEN the board is replaced by the solved panel
		expect(testSubject.getByRole("heading", { name: SOLVED_HEADING })).toBeInTheDocument();
		expect(testSubject.queryByTestId(BOARD_TEST_ID)).toBeNull();
	});
});
