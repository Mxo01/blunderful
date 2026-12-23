import { act, fireEvent, render } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import type { CSSProperties } from "react";
import type { Arrow, PieceDropHandlerArgs, SquareHandlerArgs } from "react-chessboard";
import { MemoryRouter } from "react-router";
import { beforeEach, describe, expect, it, vi } from "vite-plus/test";
import { playMoveSound, readSoundMuted, setSoundMuted, type SoundKind } from "@/lib/learn/sound";
import type { Opening } from "@/lib/openings/types";
import { OpeningsDrillPage } from "./drill-page";
import type { OpeningsLoadState } from "./use-openings";

const BOARD_TEST_ID = "board-probe";
const AUTO_REPLY_DELAY_MS = 450;

const START_FEN = "rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1";
const AFTER_E4_FEN = "rnbqkbnr/pppppppp/8/8/4P3/8/PPPP1PPP/RNBQKBNR b KQkq - 0 1";

const OPENINGS_PATH = "/learn/openings";
const DRILL_ROUTE = `${OPENINGS_PATH}/drill`;
const BACK_LINK_NAME = "Back to openings";
const BROWSE_LINK_NAME = "Browse openings";
const LOADING_LABEL = "Loading openings";
const ERROR_TITLE = "Openings did not load";
const ERROR_MESSAGE = "HTTP 500";
const EMPTY_TITLE = "No openings available";
const EMPTY_BODY = "The openings dataset has no lines to drill yet.";
const TRY_AGAIN_LABEL = "Try again";
const BRAND_LINK_NAME = "Blunderful";
const MUTE_LABEL = "Mute sounds";
const UNMUTE_LABEL = "Unmute sounds";
const WHITE_LABEL = "White";
const BLACK_LABEL = "Black";
const NEXT_OPENING_LABEL = "Next opening";
const DRILL_AGAIN_LABEL = "Drill again";
const DRILL_COMPLETE = "Drill complete";
const WRONG_FEEDBACK = "That is not the theory move. Try again.";
const ATTEMPTS_ONE = "Attempts: 1";
const MOVES_ONE_OF_TWO = "Move 1 of 2";
const MOVES_TWO_OF_TWO = "Move 2 of 2";
const MOVES_ONE_OF_ONE = "Move 1 of 1";
const THEME_STORAGE_KEY = "blunderful:theme";
const WHITE_PAWN_TYPE = "wP";
const BLACK_PAWN_TYPE = "bP";

const OPENING_A_ID = "open-a";
const OPENING_A_NAME = "Alpha line";
const OPENING_A_PGN = "1. e4";
const OPENING_A_ECO = "C20";
const OPENING_B_ID = "open-b";
const OPENING_B_NAME = "Beta line";
const OPENING_B_PGN = "1. d4";
const OPENING_B_ECO = "D00";
const OPENING_LONG_ID = "open-long";
const OPENING_LONG_NAME = "Long line";
const OPENING_LONG_PGN = "1. e4 e5";

interface BoardProbeOptions {
	position: string;
	boardOrientation: "white" | "black";
	allowDragging: boolean;
	arrows: Arrow[];
	canDragPiece: (args: { piece: { pieceType: string } }) => boolean;
	onPieceDrop: (args: PieceDropHandlerArgs) => boolean;
	onSquareClick: (args: SquareHandlerArgs) => void;
	squareStyles: Record<string, CSSProperties>;
}

interface OpeningsHookProbe {
	state: OpeningsLoadState;
	retry: ReturnType<typeof vi.fn>;
}

const probe = vi.hoisted<{ options: BoardProbeOptions | null }>(() => ({ options: null }));

const openingsHook = vi.hoisted<OpeningsHookProbe>(() => ({
	state: { status: "loading" },
	retry: vi.fn<() => void>()
}));

vi.mock("react-chessboard", () => ({
	defaultPieces: {},
	Chessboard: (props: { options: BoardProbeOptions }) => {
		probe.options = props.options;
		return <div data-testid={BOARD_TEST_ID} />;
	}
}));

vi.mock("@/lib/learn/sound", () => ({
	playMoveSound: vi.fn<(kind: SoundKind) => void>(),
	readSoundMuted: vi.fn<() => boolean>(() => false),
	setSoundMuted: vi.fn<(muted: boolean) => void>()
}));

vi.mock("./use-openings", () => ({
	useOpenings: () => ({ state: openingsHook.state, retry: openingsHook.retry })
}));

function makeOpening(overrides: Partial<Opening> = {}): Opening {
	return {
		id: OPENING_A_ID,
		eco: OPENING_A_ECO,
		name: OPENING_A_NAME,
		pgn: OPENING_A_PGN,
		uci: "e2e4",
		epd: "epd-a",
		...overrides
	};
}

function openingB(): Opening {
	return makeOpening({
		id: OPENING_B_ID,
		eco: OPENING_B_ECO,
		name: OPENING_B_NAME,
		pgn: OPENING_B_PGN,
		uci: "d2d4",
		epd: "epd-b"
	});
}

function longOpening(): Opening {
	return makeOpening({
		id: OPENING_LONG_ID,
		name: OPENING_LONG_NAME,
		pgn: OPENING_LONG_PGN,
		uci: "e2e4 e7e5",
		epd: "epd-long"
	});
}

function boardOptions(): BoardProbeOptions {
	const options = probe.options;
	if (options === null) throw new Error("Board was not rendered.");
	return options;
}

function playDrop(
	sourceSquare: string,
	targetSquare: string | null,
	pieceType: string = WHITE_PAWN_TYPE
): boolean {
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

function pageTree(route: string) {
	return (
		<MemoryRouter initialEntries={[route]}>
			<OpeningsDrillPage />
		</MemoryRouter>
	);
}

function renderDrill(route: string) {
	return render(pageTree(route));
}

function setReady(openings: readonly Opening[]) {
	openingsHook.state = { status: "ready", openings };
}

beforeEach(() => {
	probe.options = null;
	openingsHook.state = { status: "loading" };
	openingsHook.retry.mockClear();
	vi.mocked(readSoundMuted).mockReturnValue(false);
	vi.mocked(playMoveSound).mockClear();
	vi.mocked(setSoundMuted).mockClear();
});

describe("OpeningsDrillPage states", () => {
	it("renders the shell, back link and loading state while loading", () => {
		// GIVEN the hook is loading
		const testSubject = renderDrill(DRILL_ROUTE);

		// THEN the top bar, breadcrumb and skeleton show with no board
		expect(testSubject.getByRole("link", { name: BRAND_LINK_NAME })).toBeInTheDocument();
		expect(testSubject.getByRole("link", { name: BACK_LINK_NAME })).toHaveAttribute(
			"href",
			OPENINGS_PATH
		);
		expect(testSubject.getByLabelText(LOADING_LABEL)).toBeInTheDocument();
		expect(testSubject.queryByTestId(BOARD_TEST_ID)).toBeNull();
		expect(testSubject.queryByRole("heading", { name: OPENING_A_NAME })).toBeNull();
	});

	it("renders the error state, calls retry and shows the runner once ready", async () => {
		// GIVEN the hook failed
		const user = userEvent.setup();
		openingsHook.state = { status: "error", message: ERROR_MESSAGE };
		const testSubject = renderDrill(DRILL_ROUTE);

		// THEN the error explains the failure
		expect(testSubject.getByText(ERROR_TITLE)).toBeInTheDocument();
		expect(testSubject.getByText(ERROR_MESSAGE)).toBeInTheDocument();
		expect(testSubject.queryByTestId(BOARD_TEST_ID)).toBeNull();

		// WHEN the learner retries
		await user.click(testSubject.getByRole("button", { name: TRY_AGAIN_LABEL }));
		expect(openingsHook.retry).toHaveBeenCalledTimes(1);

		// WHEN the dataset becomes ready
		setReady([makeOpening()]);
		testSubject.rerender(pageTree(DRILL_ROUTE));

		// THEN the first opening renders in the runner
		expect(testSubject.getByRole("heading", { name: OPENING_A_NAME })).toBeInTheDocument();
		expect(testSubject.getByText(MOVES_ONE_OF_ONE)).toBeInTheDocument();
		expect(testSubject.queryByLabelText(LOADING_LABEL)).toBeNull();
	});

	it("renders the empty state when the dataset has no openings", () => {
		// GIVEN a ready but empty dataset
		setReady([]);

		// WHEN the page renders
		const testSubject = renderDrill(DRILL_ROUTE);

		// THEN the empty state links back to the openings list
		expect(testSubject.getByText(EMPTY_TITLE)).toBeInTheDocument();
		expect(testSubject.getByText(EMPTY_BODY)).toBeInTheDocument();
		expect(testSubject.getByRole("link", { name: BROWSE_LINK_NAME })).toHaveAttribute(
			"href",
			OPENINGS_PATH
		);
		expect(testSubject.queryByTestId(BOARD_TEST_ID)).toBeNull();
	});
});

describe("OpeningsDrillPage opening selection", () => {
	it("loads the first opening when no query is given", () => {
		// GIVEN two openings in the dataset
		setReady([makeOpening(), openingB()]);

		// WHEN the page renders without a query
		const testSubject = renderDrill(DRILL_ROUTE);

		// THEN the first opening mounts as White at the start
		expect(testSubject.getByRole("heading", { name: OPENING_A_NAME })).toBeInTheDocument();
		expect(testSubject.getByText(OPENING_A_ECO)).toBeInTheDocument();
		expect(testSubject.getByText("Playing as White")).toBeInTheDocument();
		expect(testSubject.getByText(MOVES_ONE_OF_ONE)).toBeInTheDocument();
		expect(boardOptions().position).toBe(START_FEN);
		expect(boardOptions().boardOrientation).toBe("white");
	});

	it("loads the opening named in the query string", () => {
		// GIVEN two openings in the dataset
		setReady([makeOpening(), openingB()]);

		// WHEN the query names the second opening
		const testSubject = renderDrill(`${DRILL_ROUTE}?opening=${OPENING_B_ID}`);

		// THEN the second opening mounts
		expect(testSubject.getByRole("heading", { name: OPENING_B_NAME })).toBeInTheDocument();
		expect(testSubject.getByText(OPENING_B_ECO)).toBeInTheDocument();
		expect(boardOptions().position).toBe(START_FEN);
	});

	it("falls back to the first opening for an unknown opening id", () => {
		// GIVEN two openings in the dataset
		setReady([makeOpening(), openingB()]);

		// WHEN the query names an opening that does not exist
		const testSubject = renderDrill(`${DRILL_ROUTE}?opening=missing`);

		// THEN the first opening mounts instead
		expect(testSubject.getByRole("heading", { name: OPENING_A_NAME })).toBeInTheDocument();
		expect(testSubject.queryByRole("heading", { name: OPENING_B_NAME })).toBeNull();
	});

	it("falls back to the first opening when the query value is empty", () => {
		// GIVEN two openings in the dataset
		setReady([makeOpening(), openingB()]);

		// WHEN the query parameter is present but empty
		const testSubject = renderDrill(`${DRILL_ROUTE}?opening=`);

		// THEN the first opening mounts
		expect(testSubject.getByRole("heading", { name: OPENING_A_NAME })).toBeInTheDocument();
	});
});

describe("OpeningsDrillPage session controls", () => {
	it("switches sides with a fresh runner, ignores the active side and keeps timer cleanup", () => {
		// GIVEN a two-ply line
		vi.useFakeTimers();
		setReady([longOpening()]);
		const testSubject = renderDrill(DRILL_ROUTE);
		expect(boardOptions().boardOrientation).toBe("white");

		// WHEN the learner switches to Black
		fireEvent.click(testSubject.getByRole("button", { name: BLACK_LABEL }));

		// THEN the runner remounts as Black and waits for White's reply
		expect(testSubject.getByText("Playing as Black")).toBeInTheDocument();
		expect(boardOptions().boardOrientation).toBe("black");
		expect(testSubject.getByText(MOVES_ONE_OF_TWO)).toBeInTheDocument();
		expect(testSubject.getByRole("button", { name: BLACK_LABEL })).toHaveAttribute(
			"aria-pressed",
			"true"
		);

		// WHEN White's scripted first move lands and the learner plays a wrong move
		act(() => {
			vi.advanceTimersByTime(AUTO_REPLY_DELAY_MS);
		});
		expect(testSubject.getByText(MOVES_TWO_OF_TWO)).toBeInTheDocument();
		expect(boardOptions().position).toBe(AFTER_E4_FEN);
		expect(boardOptions().allowDragging).toBe(true);
		expect(playDrop("e7", "e6", BLACK_PAWN_TYPE)).toBe(false);
		expect(testSubject.getByText(WRONG_FEEDBACK)).toBeInTheDocument();
		expect(testSubject.getByText(ATTEMPTS_ONE)).toBeInTheDocument();

		// WHEN the learner taps the already active side
		fireEvent.click(testSubject.getByRole("button", { name: BLACK_LABEL }));

		// THEN the runner keeps its progress and attempts
		expect(testSubject.getByText(ATTEMPTS_ONE)).toBeInTheDocument();
		expect(testSubject.getByText(MOVES_TWO_OF_TWO)).toBeInTheDocument();

		// WHEN the learner switches back to White
		fireEvent.click(testSubject.getByRole("button", { name: WHITE_LABEL }));

		// THEN the runner remounts fresh as White at the start
		expect(testSubject.getByText("Playing as White")).toBeInTheDocument();
		expect(boardOptions().boardOrientation).toBe("white");
		expect(boardOptions().position).toBe(START_FEN);
		expect(testSubject.getByText(MOVES_ONE_OF_TWO)).toBeInTheDocument();
		expect(testSubject.queryByText(ATTEMPTS_ONE)).toBeNull();
		expect(testSubject.queryByText(WRONG_FEEDBACK)).toBeNull();
	});

	it("advances to the next opening in dataset order and wraps at the end", async () => {
		// GIVEN two single-move openings
		const user = userEvent.setup();
		setReady([makeOpening(), openingB()]);
		const testSubject = renderDrill(DRILL_ROUTE);

		// WHEN the learner finishes the first opening
		expect(playDrop("e2", "e4")).toBe(true);

		// THEN the completion panel offers the next opening
		expect(testSubject.getByRole("heading", { name: DRILL_COMPLETE })).toBeInTheDocument();
		expect(testSubject.getByText(/You reached the end of Alpha line as White/)).toBeInTheDocument();
		expect(testSubject.getByRole("link", { name: BROWSE_LINK_NAME })).toHaveAttribute(
			"href",
			OPENINGS_PATH
		);

		// WHEN the learner advances
		await user.click(testSubject.getByRole("button", { name: NEXT_OPENING_LABEL }));

		// THEN the second opening mounts at the start
		expect(testSubject.getByRole("heading", { name: OPENING_B_NAME })).toBeInTheDocument();
		expect(testSubject.getByText(OPENING_B_ECO)).toBeInTheDocument();
		expect(testSubject.queryByRole("heading", { name: DRILL_COMPLETE })).toBeNull();
		expect(boardOptions().position).toBe(START_FEN);
		expect(testSubject.getByText(MOVES_ONE_OF_ONE)).toBeInTheDocument();

		// WHEN the learner finishes the last opening and advances
		expect(playDrop("d2", "d4")).toBe(true);
		await user.click(testSubject.getByRole("button", { name: NEXT_OPENING_LABEL }));

		// THEN the cycle wraps back to the first opening
		expect(testSubject.getByRole("heading", { name: OPENING_A_NAME })).toBeInTheDocument();
		expect(testSubject.queryByRole("heading", { name: DRILL_COMPLETE })).toBeNull();
		expect(boardOptions().position).toBe(START_FEN);
	});

	it("restarts the same opening with a fresh runner on drill again", async () => {
		// GIVEN a single-move opening with one wrong attempt on record
		const user = userEvent.setup();
		setReady([makeOpening()]);
		const testSubject = renderDrill(DRILL_ROUTE);
		expect(playDrop("e2", "e3")).toBe(false);
		expect(testSubject.getByText(ATTEMPTS_ONE)).toBeInTheDocument();
		expect(playDrop("e2", "e4")).toBe(true);
		expect(testSubject.getByRole("heading", { name: DRILL_COMPLETE })).toBeInTheDocument();

		// WHEN the learner drills the line again
		await user.click(testSubject.getByRole("button", { name: DRILL_AGAIN_LABEL }));

		// THEN the runner remounts at the start with no attempts or feedback
		expect(testSubject.queryByRole("heading", { name: DRILL_COMPLETE })).toBeNull();
		expect(boardOptions().position).toBe(START_FEN);
		expect(testSubject.getByText(MOVES_ONE_OF_ONE)).toBeInTheDocument();
		expect(testSubject.queryByText(ATTEMPTS_ONE)).toBeNull();
		expect(testSubject.queryByText(WRONG_FEEDBACK)).toBeNull();
	});

	it("falls back to the no openings state when the dataset empties before advancing", () => {
		// GIVEN a mounted session that has just completed its line
		setReady([makeOpening()]);
		const testSubject = renderDrill(DRILL_ROUTE);
		expect(playDrop("e2", "e4")).toBe(true);
		expect(testSubject.getByRole("heading", { name: DRILL_COMPLETE })).toBeInTheDocument();

		// WHEN the dataset shrinks to nothing
		setReady([]);
		testSubject.rerender(pageTree(DRILL_ROUTE));

		// WHEN the learner asks for the next opening
		fireEvent.click(testSubject.getByRole("button", { name: NEXT_OPENING_LABEL }));

		// THEN the page falls back to the empty state
		expect(testSubject.getByText(EMPTY_TITLE)).toBeInTheDocument();
		expect(testSubject.queryByRole("heading", { name: DRILL_COMPLETE })).toBeNull();
	});

	it("toggles the sound preference without writing opening progress to storage", async () => {
		// GIVEN the runner mounted with storage spied
		const user = userEvent.setup();
		const setItem = vi.spyOn(localStorage, "setItem");
		setReady([makeOpening()]);
		const testSubject = renderDrill(DRILL_ROUTE);

		// WHEN the learner mutes and unmutes the sounds
		await user.click(testSubject.getByRole("button", { name: MUTE_LABEL }));
		expect(setSoundMuted).toHaveBeenCalledWith(true);
		expect(testSubject.getByRole("button", { name: UNMUTE_LABEL })).toHaveAttribute(
			"aria-pressed",
			"true"
		);
		await user.click(testSubject.getByRole("button", { name: UNMUTE_LABEL }));
		expect(setSoundMuted).toHaveBeenLastCalledWith(false);
		expect(testSubject.getByRole("button", { name: MUTE_LABEL })).toHaveAttribute(
			"aria-pressed",
			"false"
		);

		// THEN the only storage writes are the theme preference, never openings or SRS keys
		const nonThemeWrites = setItem.mock.calls.filter(([key]) => key !== THEME_STORAGE_KEY);
		expect(nonThemeWrites).toEqual([]);
		setItem.mockRestore();
	});
});
