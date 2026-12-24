import { act, fireEvent, render } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import type { CSSProperties } from "react";
import type { Arrow, PieceDropHandlerArgs, SquareHandlerArgs } from "react-chessboard";
import { MemoryRouter } from "react-router";
import { beforeEach, describe, expect, it, vi } from "vite-plus/test";
import { playMoveSound, readSoundMuted, setSoundMuted, type SoundKind } from "@/lib/learn/sound";
import type { Opening, OpeningSide } from "@/lib/openings/types";
import { DrillRunner } from "./drill-runner";

const BOARD_TEST_ID = "board-probe";
const AUTO_REPLY_DELAY_MS = 450;
const DRILL_ROUTE = "/learn/openings/drill";
const OPENINGS_PATH = "/learn/openings";

const START_FEN = "rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1";
const AFTER_E4_FEN = "rnbqkbnr/pppppppp/8/8/4P3/8/PPPP1PPP/RNBQKBNR b KQkq - 0 1";
const AFTER_E4_E5_FEN = "rnbqkbnr/pppp1ppp/8/4p3/4P3/8/PPPP1PPP/RNBQKBNR w KQkq - 0 2";
const AFTER_E4_D5_FEN = "rnbqkbnr/ppp1pppp/8/3p4/4P3/8/PPPP1PPP/RNBQKBNR w KQkq - 0 2";
const AFTER_EXD5_FEN = "rnbqkbnr/ppp1pppp/8/3P4/8/8/PPPP1PPP/RNBQKBNR b KQkq - 0 2";
const AFTER_E4_A6_E5_D5_FEN = "rnbqkbnr/1pp1pppp/p7/3pP3/8/8/PPPP1PPP/RNBQKBNR w KQkq d6 0 3";

const EPD_START = "rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq -";
const EPD_MISMATCH = "8/8/8/8/8/8/8/8 w - -";

const WHITE_LINE_PGN = "1. e4 e5 2. Nf3";
const CAPTURE_LINE_PGN = "1. e4 d5 2. exd5";
const CAPTURE_REPLY_PGN = "1. e4 d5 2. exd5 Qxd5";
const BLACK_LINE_PGN = "1. e4 e5";
const EN_PASSANT_LINE_PGN = "1. e4 a6 2. e5 d5 3. exd6";
const CASTLING_LINE_PGN = "1. e4 e5 2. Nf3 Nc6 3. Bc4 Bc5 4. O-O";
const PROMOTION_LINE_PGN = "1. b4 h5 2. b5 h4 3. b6 h3 4. bxa7 hxg2 5. axb8=Q";
const UNDER_PROMOTION_LINE_PGN = "1. b4 h5 2. b5 h4 3. b6 h3 4. bxa7 hxg2 5. axb8=N";

const OPENING_ID = "opening-main";
const OPENING_NAME = "Main opening";
const OPENING_ECO = "C20";
const OPENING_EPD = "epd-main";
const MISMATCH_OPENING_ID = "mismatch";
const MISMATCH_OPENING_NAME = "Mismatch line";
const TRANSPOSITION_OPENING_ID = "transposed";
const TRANSPOSITION_OPENING_NAME = "Transposed line";

const WHITE_PAWN_TYPE = "wP";
const BLACK_PAWN_TYPE = "bP";
const WHITE_KNIGHT_TYPE = "wN";
const BLACK_KNIGHT_TYPE = "bN";
const WHITE_BISHOP_TYPE = "wB";
const WHITE_ROOK_TYPE = "wR";
const WHITE_KING_TYPE = "wK";

const SOUND_MOVE = "move";
const SOUND_CAPTURE = "capture";
const CORRECT_FEEDBACK = "Correct move.";
const WRONG_FEEDBACK = "That is not the theory move. Try again.";
const ILLEGAL_FEEDBACK = "That move is not legal. Try again.";
const HINT_ARROW_COLOR = "#c2410c";
const HINT_E4_TEXT = "The theory move is e4.";
const HINT_LABEL = "Show hint";
const MUTE_LABEL = "Mute sounds";
const UNMUTE_LABEL = "Unmute sounds";
const WHITE_LABEL = "White";
const BLACK_LABEL = "Black";
const PLAYING_AS_WHITE = "Playing as White";
const PLAYING_AS_BLACK = "Playing as Black";
const DRILL_COMPLETE = "Drill complete";
const NEXT_OPENING_LABEL = "Next opening";
const DRILL_AGAIN_LABEL = "Drill again";
const BROWSE_OPENINGS_LABEL = "Browse openings";
const TRANSPOSITION_LABEL = "Transposition";
const EMPTY_TITLE = "No moves to drill";
const EMPTY_BODY = "This opening has no line to practise yet.";
const ESCAPE_KEY = "Escape";
const ENTER_KEY = "Enter";
const KEYDOWN_EVENT = "keydown";
const ATTEMPTS_ONE = "Attempts: 1";
const ATTEMPTS_TWO = "Attempts: 2";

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

const PROMOTION_SETUP_MOVES: readonly (readonly [string, string])[] = [
	["b2", "b4"],
	["b4", "b5"],
	["b5", "b6"],
	["b6", "a7"]
];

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

interface RunnerProps {
	opening: Opening;
	openings: readonly Opening[];
	side: OpeningSide;
	onSideChange: (side: OpeningSide) => void;
	onNextOpening: () => void;
	onDrillAgain: () => void;
}

const probe = vi.hoisted<{ options: BoardProbeOptions | null }>(() => ({ options: null }));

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

function makeOpening(overrides: Partial<Opening> = {}): Opening {
	return {
		id: OPENING_ID,
		eco: OPENING_ECO,
		name: OPENING_NAME,
		pgn: WHITE_LINE_PGN,
		uci: "e2e4 e7e5 g1f3",
		epd: OPENING_EPD,
		...overrides
	};
}

function makeRunnerProps(overrides: Partial<RunnerProps> = {}): RunnerProps {
	const opening = overrides.opening ?? makeOpening();
	return {
		opening,
		openings: overrides.openings ?? [opening],
		side: overrides.side ?? "white",
		onSideChange: overrides.onSideChange ?? (() => {}),
		onNextOpening: overrides.onNextOpening ?? (() => {}),
		onDrillAgain: overrides.onDrillAgain ?? (() => {})
	};
}

function runnerTree(props: RunnerProps, key?: string) {
	return (
		<MemoryRouter initialEntries={[DRILL_ROUTE]}>
			<DrillRunner
				key={key}
				{...props}
			/>
		</MemoryRouter>
	);
}

function renderRunner(overrides: Partial<RunnerProps> = {}) {
	const props = makeRunnerProps(overrides);
	const testSubject = render(runnerTree(props));
	return { testSubject, props };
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

function playClick(square: string, pieceType: string | null = null) {
	act(() => {
		boardOptions().onSquareClick({
			piece: pieceType === null ? null : { pieceType },
			square
		});
	});
}

function advanceAutoReply() {
	act(() => {
		vi.advanceTimersByTime(AUTO_REPLY_DELAY_MS);
	});
}

function playPromotionSetup() {
	for (const [from, to] of PROMOTION_SETUP_MOVES) {
		expect(playDrop(from, to)).toBe(true);
		advanceAutoReply();
	}
}

beforeEach(() => {
	probe.options = null;
	vi.mocked(readSoundMuted).mockReturnValue(false);
	vi.mocked(playMoveSound).mockClear();
	vi.mocked(setSoundMuted).mockClear();
});

describe("DrillRunner header and controls", () => {
	it("renders the opening header, side toggle, progress and mute control", async () => {
		// GIVEN a three-ply opening drilled as White
		const user = userEvent.setup();
		const onSideChange = vi.fn<(side: OpeningSide) => void>();
		const opening = makeOpening();
		const { testSubject } = renderRunner({ opening, onSideChange });

		// THEN the header, badge, side toggle and progress describe the session
		expect(testSubject.getByRole("heading", { name: opening.name })).toBeInTheDocument();
		expect(testSubject.getByText(OPENING_ECO)).toBeInTheDocument();
		expect(testSubject.getByText(PLAYING_AS_WHITE)).toBeInTheDocument();
		expect(testSubject.getByText("Move 1 of 3")).toBeInTheDocument();
		const whiteButton = testSubject.getByRole("button", { name: WHITE_LABEL });
		const blackButton = testSubject.getByRole("button", { name: BLACK_LABEL });
		expect(whiteButton).toHaveAttribute("aria-pressed", "true");
		expect(blackButton).toHaveAttribute("aria-pressed", "false");

		// THEN the board is interactive for the learner's side only
		const options = boardOptions();
		expect(options.position).toBe(START_FEN);
		expect(options.boardOrientation).toBe("white");
		expect(options.allowDragging).toBe(true);
		expect(options.arrows).toEqual([]);
		expect(options.squareStyles).toEqual({});
		expect(options.canDragPiece({ piece: { pieceType: WHITE_PAWN_TYPE } })).toBe(true);
		expect(options.canDragPiece({ piece: { pieceType: BLACK_PAWN_TYPE } })).toBe(false);

		// THEN the hint button and unmuted sound control are shown
		expect(testSubject.getByRole("button", { name: HINT_LABEL })).toBeInTheDocument();
		const muteButton = testSubject.getByRole("button", { name: MUTE_LABEL });
		expect(muteButton).toHaveAttribute("aria-pressed", "false");

		// WHEN the learner mutes and unmutes the sounds
		await user.click(muteButton);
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

		// WHEN the learner picks a side
		await user.click(blackButton);
		expect(onSideChange).toHaveBeenCalledWith("black");
		await user.click(whiteButton);
		expect(onSideChange).toHaveBeenLastCalledWith("white");
	});

	it("starts muted when the stored preference is muted", async () => {
		// GIVEN a stored muted preference
		vi.mocked(readSoundMuted).mockReturnValue(true);
		const user = userEvent.setup();
		const { testSubject } = renderRunner();

		// THEN the control reads as muted
		const unmuteButton = testSubject.getByRole("button", { name: UNMUTE_LABEL });
		expect(unmuteButton).toHaveAttribute("aria-pressed", "true");

		// WHEN the learner unmutes
		await user.click(unmuteButton);

		// THEN the preference is cleared
		expect(setSoundMuted).toHaveBeenCalledWith(false);
		expect(testSubject.getByRole("button", { name: MUTE_LABEL })).toHaveAttribute(
			"aria-pressed",
			"false"
		);
	});

	it("renders the empty state when the opening has no moves", () => {
		// GIVEN an opening with an empty line
		const { testSubject } = renderRunner({ opening: makeOpening({ pgn: "" }) });

		// THEN the empty state explains the gap and links back to the list
		expect(testSubject.getByText(EMPTY_TITLE)).toBeInTheDocument();
		expect(testSubject.getByText(EMPTY_BODY)).toBeInTheDocument();
		expect(testSubject.getByRole("link", { name: BROWSE_OPENINGS_LABEL })).toHaveAttribute(
			"href",
			OPENINGS_PATH
		);
		expect(testSubject.queryByTestId(BOARD_TEST_ID)).toBeNull();
	});
});

describe("DrillRunner board moves", () => {
	it("accepts the white theory move by drag, auto-replies and completes the line", () => {
		// GIVEN a three-ply opening drilled as White
		vi.useFakeTimers();
		const opening = makeOpening();
		const onNextOpening = vi.fn<() => void>();
		const onDrillAgain = vi.fn<() => void>();
		const { testSubject } = renderRunner({ opening, onNextOpening, onDrillAgain });

		// WHEN the learner drags the theory move
		expect(playDrop("e2", "e4")).toBe(true);

		// THEN the move sound plays, the board advances and input blocks for the reply
		expect(playMoveSound).toHaveBeenCalledWith(SOUND_MOVE);
		expect(boardOptions().position).toBe(AFTER_E4_FEN);
		expect(testSubject.getByText(CORRECT_FEEDBACK)).toBeInTheDocument();
		expect(testSubject.getByText("Move 2 of 3")).toBeInTheDocument();
		expect(boardOptions().allowDragging).toBe(false);
		expect(boardOptions().canDragPiece({ piece: { pieceType: WHITE_PAWN_TYPE } })).toBe(false);

		// WHEN the learner tries to move while the opponent replies
		expect(playDrop("e4", "e5")).toBe(false);
		playClick("e7", BLACK_PAWN_TYPE);
		expect(boardOptions().squareStyles).toEqual({});
		expect(playMoveSound).toHaveBeenCalledTimes(1);

		// WHEN the reply delay elapses
		advanceAutoReply();

		// THEN the scripted reply plays and the learner moves again
		expect(playMoveSound).toHaveBeenCalledTimes(2);
		expect(playMoveSound).toHaveBeenLastCalledWith(SOUND_MOVE);
		expect(boardOptions().position).toBe(AFTER_E4_E5_FEN);
		expect(testSubject.getByText("Move 3 of 3")).toBeInTheDocument();
		expect(boardOptions().allowDragging).toBe(true);
		expect(boardOptions().canDragPiece({ piece: { pieceType: WHITE_PAWN_TYPE } })).toBe(true);

		// WHEN the learner plays the final move
		expect(playDrop("g1", "f3", WHITE_KNIGHT_TYPE)).toBe(true);

		// THEN the completion panel replaces the board and the callbacks fire
		expect(playMoveSound).toHaveBeenCalledTimes(3);
		expect(testSubject.getByRole("heading", { name: DRILL_COMPLETE })).toBeInTheDocument();
		expect(
			testSubject.getByText(new RegExp(`You reached the end of ${opening.name} as White`))
		).toBeInTheDocument();
		expect(testSubject.queryByTestId(BOARD_TEST_ID)).toBeNull();
		expect(testSubject.getByRole("link", { name: BROWSE_OPENINGS_LABEL })).toHaveAttribute(
			"href",
			OPENINGS_PATH
		);
		fireEvent.click(testSubject.getByRole("button", { name: NEXT_OPENING_LABEL }));
		expect(onNextOpening).toHaveBeenCalledTimes(1);
		fireEvent.click(testSubject.getByRole("button", { name: DRILL_AGAIN_LABEL }));
		expect(onDrillAgain).toHaveBeenCalledTimes(1);
	});

	it("plays capture sounds for a learner capture and an opponent capture reply", () => {
		// GIVEN a line where both sides capture
		vi.useFakeTimers();
		const opening = makeOpening({ pgn: CAPTURE_REPLY_PGN });
		const { testSubject } = renderRunner({ opening });

		// WHEN White plays and Black replies
		expect(playDrop("e2", "e4")).toBe(true);
		advanceAutoReply();
		expect(boardOptions().position).toBe(AFTER_E4_D5_FEN);

		// WHEN White captures the pawn
		expect(playDrop("e4", "d5")).toBe(true);
		expect(playMoveSound).toHaveBeenLastCalledWith(SOUND_CAPTURE);
		expect(playMoveSound).toHaveBeenCalledTimes(3);
		expect(boardOptions().position).toBe(AFTER_EXD5_FEN);

		// WHEN the opponent recaptures after the delay
		advanceAutoReply();

		// THEN the capture sound plays and the line completes
		expect(playMoveSound).toHaveBeenLastCalledWith(SOUND_CAPTURE);
		expect(playMoveSound).toHaveBeenCalledTimes(4);
		expect(testSubject.getByRole("heading", { name: DRILL_COMPLETE })).toBeInTheDocument();
	});

	it("starts as Black, auto-plays White's first move and lets the learner reply", () => {
		// GIVEN a two-ply opening drilled as Black
		vi.useFakeTimers();
		const opening = makeOpening({ pgn: BLACK_LINE_PGN });
		const { testSubject } = renderRunner({ opening, side: "black" });

		// THEN the board faces Black and blocks input until White has moved
		expect(testSubject.getByText(PLAYING_AS_BLACK)).toBeInTheDocument();
		expect(boardOptions().boardOrientation).toBe("black");
		expect(testSubject.getByText("Move 1 of 2")).toBeInTheDocument();
		expect(boardOptions().allowDragging).toBe(false);
		expect(boardOptions().canDragPiece({ piece: { pieceType: BLACK_PAWN_TYPE } })).toBe(false);
		playClick("e7", BLACK_PAWN_TYPE);
		expect(boardOptions().squareStyles).toEqual({});

		// WHEN the auto-reply delay elapses
		advanceAutoReply();

		// THEN White's move plays and Black can drag own pieces
		expect(playMoveSound).toHaveBeenCalledWith(SOUND_MOVE);
		expect(boardOptions().position).toBe(AFTER_E4_FEN);
		expect(testSubject.getByText("Move 2 of 2")).toBeInTheDocument();
		expect(boardOptions().allowDragging).toBe(true);
		expect(boardOptions().canDragPiece({ piece: { pieceType: BLACK_PAWN_TYPE } })).toBe(true);
		expect(boardOptions().canDragPiece({ piece: { pieceType: WHITE_PAWN_TYPE } })).toBe(false);

		// WHEN Black plays the theory move
		expect(playDrop("e7", "e5", BLACK_PAWN_TYPE)).toBe(true);

		// THEN the line completes as Black
		expect(playMoveSound).toHaveBeenCalledTimes(2);
		expect(testSubject.getByRole("heading", { name: DRILL_COMPLETE })).toBeInTheDocument();
		expect(
			testSubject.getByText(new RegExp(`You reached the end of ${opening.name} as Black`))
		).toBeInTheDocument();
	});

	it("rejects missing targets, wrong moves and illegal moves with feedback and attempts", () => {
		// GIVEN a three-ply opening drilled as White
		vi.useFakeTimers();
		const { testSubject } = renderRunner({ opening: makeOpening() });

		// WHEN the drop has no target or targets its own square
		expect(playDrop("e2", null)).toBe(false);
		expect(playDrop("e2", "e2")).toBe(false);

		// THEN nothing is counted or played
		expect(playMoveSound).not.toHaveBeenCalled();
		expect(testSubject.queryByText(/Attempts:/)).toBeNull();

		// WHEN the learner plays a legal but wrong move
		expect(playDrop("e2", "e3")).toBe(false);

		// THEN the wrong-move feedback appears and one attempt is counted
		expect(testSubject.getByText(WRONG_FEEDBACK)).toBeInTheDocument();
		expect(testSubject.getByText(ATTEMPTS_ONE)).toBeInTheDocument();
		expect(boardOptions().position).toBe(START_FEN);
		expect(playMoveSound).not.toHaveBeenCalled();

		// WHEN the learner drops onto an illegal square
		expect(playDrop("e2", "e5")).toBe(false);

		// THEN the illegal feedback replaces the previous one and attempts grow
		expect(testSubject.getByText(ILLEGAL_FEEDBACK)).toBeInTheDocument();
		expect(testSubject.getByText(ATTEMPTS_TWO)).toBeInTheDocument();
		expect(testSubject.queryByText(WRONG_FEEDBACK)).toBeNull();
		expect(playMoveSound).not.toHaveBeenCalled();

		// WHEN the learner finally plays the theory move
		expect(playDrop("e2", "e4")).toBe(true);

		// THEN the move plays and the attempts stay until the runner remounts
		expect(playMoveSound).toHaveBeenCalledWith(SOUND_MOVE);
		expect(testSubject.getByText(CORRECT_FEEDBACK)).toBeInTheDocument();
		expect(testSubject.getByText(ATTEMPTS_TWO)).toBeInTheDocument();
		expect(boardOptions().position).toBe(AFTER_E4_FEN);
	});

	it("selects own pieces by click, styles destinations and clears or switches the selection", () => {
		// GIVEN a three-ply opening drilled as White
		const { testSubject } = renderRunner({ opening: makeOpening() });

		// THEN nothing is marked before a piece is selected
		expect(boardOptions().squareStyles).toEqual({});

		// WHEN the learner clicks the e2 pawn
		playClick("e2", WHITE_PAWN_TYPE);

		// THEN the square and its quiet destinations are styled
		expect(boardOptions().squareStyles).toEqual({
			e2: SELECTED_SQUARE_STYLE,
			e3: MOVE_DESTINATION_STYLE,
			e4: MOVE_DESTINATION_STYLE
		});

		// WHEN the learner clicks a blocked own piece
		playClick("a1", WHITE_ROOK_TYPE);

		// THEN only the selected square is styled, with no destinations
		expect(boardOptions().squareStyles).toEqual({ a1: SELECTED_SQUARE_STYLE });

		// WHEN the learner clicks another own piece
		playClick("a2", WHITE_PAWN_TYPE);

		// THEN the selection switches to that piece
		expect(boardOptions().squareStyles).toEqual({
			a2: SELECTED_SQUARE_STYLE,
			a3: MOVE_DESTINATION_STYLE,
			a4: MOVE_DESTINATION_STYLE
		});

		// WHEN the learner clicks the selected piece again
		playClick("a2", WHITE_PAWN_TYPE);

		// THEN the selection clears
		expect(boardOptions().squareStyles).toEqual({});

		// WHEN the learner selects a piece and clicks an empty non-destination square
		playClick("e2", WHITE_PAWN_TYPE);
		playClick("d4");

		// THEN the selection clears
		expect(boardOptions().squareStyles).toEqual({});

		// WHEN the learner selects a piece and clicks an opponent piece
		playClick("e2", WHITE_PAWN_TYPE);
		playClick("e7", BLACK_PAWN_TYPE);

		// THEN the selection clears
		expect(boardOptions().squareStyles).toEqual({});

		// WHEN the learner clicks an empty square with nothing selected
		playClick("e4");

		// THEN nothing is selected or played
		expect(boardOptions().squareStyles).toEqual({});
		expect(boardOptions().position).toBe(START_FEN);
		expect(playMoveSound).not.toHaveBeenCalled();
		expect(testSubject.queryByText(/Attempts:/)).toBeNull();
	});

	it("clears a click selection on Escape, ignores other keys and removes the listener", () => {
		// GIVEN a rendered opening with a listener spy
		const removeSpy = vi.spyOn(window, "removeEventListener");
		const { testSubject } = renderRunner({ opening: makeOpening() });

		// WHEN the learner selects a piece and presses a non-Escape key
		playClick("e2", WHITE_PAWN_TYPE);
		fireEvent.keyDown(window, { key: ENTER_KEY });

		// THEN the selection stays
		expect(boardOptions().squareStyles.e2).toEqual(SELECTED_SQUARE_STYLE);

		// WHEN the learner switches to another piece
		removeSpy.mockClear();
		playClick("a2", WHITE_PAWN_TYPE);

		// THEN the old keydown listener is removed
		expect(removeSpy).toHaveBeenCalledWith(KEYDOWN_EVENT, expect.any(Function));

		// WHEN the learner presses Escape
		removeSpy.mockClear();
		fireEvent.keyDown(window, { key: ESCAPE_KEY });

		// THEN the selection clears and the listener is removed
		expect(boardOptions().squareStyles).toEqual({});
		expect(removeSpy).toHaveBeenCalledWith(KEYDOWN_EVENT, expect.any(Function));

		// WHEN a piece is selected and the runner unmounts
		playClick("e2", WHITE_PAWN_TYPE);
		removeSpy.mockClear();
		testSubject.unmount();
		expect(removeSpy).toHaveBeenCalledWith(KEYDOWN_EVENT, expect.any(Function));
		removeSpy.mockRestore();
	});

	it("plays the theory move by click and auto-replies", () => {
		// GIVEN a three-ply opening drilled as White
		vi.useFakeTimers();
		const { testSubject } = renderRunner({ opening: makeOpening() });

		// WHEN the learner clicks the e2 pawn and then e4
		playClick("e2", WHITE_PAWN_TYPE);
		playClick("e4");

		// THEN the move plays, markers clear and the opponent replies after the delay
		expect(playMoveSound).toHaveBeenCalledWith(SOUND_MOVE);
		expect(boardOptions().position).toBe(AFTER_E4_FEN);
		expect(boardOptions().squareStyles).toEqual({});
		expect(testSubject.getByText(CORRECT_FEEDBACK)).toBeInTheDocument();
		expect(testSubject.queryByText(/Attempts:/)).toBeNull();
		advanceAutoReply();
		expect(boardOptions().position).toBe(AFTER_E4_E5_FEN);
		expect(playMoveSound).toHaveBeenCalledTimes(2);
	});

	it("captures by clicking the capture destination and reports a wrong destination click", () => {
		// GIVEN a capture step reached after the auto-reply
		vi.useFakeTimers();
		const opening = makeOpening({ pgn: CAPTURE_LINE_PGN });
		const { testSubject } = renderRunner({ opening });
		expect(playDrop("e2", "e4")).toBe(true);
		advanceAutoReply();
		expect(boardOptions().position).toBe(AFTER_E4_D5_FEN);

		// WHEN the learner selects the pawn
		playClick("e4", WHITE_PAWN_TYPE);

		// THEN the quiet destination gets a dot and the capture destination a ring
		expect(boardOptions().squareStyles).toEqual({
			e4: SELECTED_SQUARE_STYLE,
			e5: MOVE_DESTINATION_STYLE,
			d5: CAPTURE_DESTINATION_STYLE
		});

		// WHEN the learner clicks a legal destination that is not the theory move
		playClick("e5");

		// THEN feedback and attempts appear, the selection clears and nothing plays
		expect(testSubject.getByText(WRONG_FEEDBACK)).toBeInTheDocument();
		expect(testSubject.getByText(ATTEMPTS_ONE)).toBeInTheDocument();
		expect(boardOptions().squareStyles).toEqual({});
		expect(boardOptions().position).toBe(AFTER_E4_D5_FEN);
		expect(playMoveSound).toHaveBeenCalledTimes(2);

		// WHEN the learner selects the pawn again and clicks the capture square
		playClick("e4", WHITE_PAWN_TYPE);
		playClick("d5", BLACK_PAWN_TYPE);

		// THEN the capture plays and the line completes
		expect(playMoveSound).toHaveBeenLastCalledWith(SOUND_CAPTURE);
		expect(playMoveSound).toHaveBeenCalledTimes(3);
		expect(testSubject.getByRole("heading", { name: DRILL_COMPLETE })).toBeInTheDocument();
	});

	it("deduplicates promotion destinations and promotes by click", () => {
		// GIVEN a line reaching a capturing promotion
		vi.useFakeTimers();
		const opening = makeOpening({ pgn: PROMOTION_LINE_PGN });
		const { testSubject } = renderRunner({ opening });
		playPromotionSetup();
		expect(playMoveSound).toHaveBeenLastCalledWith(SOUND_CAPTURE);

		// WHEN the learner selects the pawn on the seventh rank
		playClick("a7", WHITE_PAWN_TYPE);

		// THEN every promotion collapses into one capture marker on b8
		expect(boardOptions().squareStyles).toEqual({
			a7: SELECTED_SQUARE_STYLE,
			b8: CAPTURE_DESTINATION_STYLE
		});

		// WHEN the learner clicks the promotion square
		playClick("b8", BLACK_KNIGHT_TYPE);

		// THEN the queen promotion plays with the capture sound and completes the line
		expect(playMoveSound).toHaveBeenLastCalledWith(SOUND_CAPTURE);
		expect(testSubject.getByRole("heading", { name: DRILL_COMPLETE })).toBeInTheDocument();
	});

	it("accepts an underpromotion by drag, trying every promotion choice", () => {
		// GIVEN a line whose final move promotes to a knight
		vi.useFakeTimers();
		const opening = makeOpening({ pgn: UNDER_PROMOTION_LINE_PGN });
		const { testSubject } = renderRunner({ opening });
		playPromotionSetup();

		// WHEN the learner drags the pawn to b8
		expect(playDrop("a7", "b8", WHITE_PAWN_TYPE)).toBe(true);

		// THEN the knight promotion is accepted after the other choices are rejected
		expect(playMoveSound).toHaveBeenLastCalledWith(SOUND_CAPTURE);
		expect(testSubject.getByRole("heading", { name: DRILL_COMPLETE })).toBeInTheDocument();
	});

	it("marks the en passant destination and plays the en passant capture by click", () => {
		// GIVEN a line offering an en passant capture
		vi.useFakeTimers();
		const opening = makeOpening({ pgn: EN_PASSANT_LINE_PGN });
		const { testSubject } = renderRunner({ opening });
		expect(playDrop("e2", "e4")).toBe(true);
		advanceAutoReply();
		expect(playDrop("e4", "e5")).toBe(true);
		advanceAutoReply();
		expect(boardOptions().position).toBe(AFTER_E4_A6_E5_D5_FEN);

		// WHEN the learner selects the e5 pawn
		playClick("e5", WHITE_PAWN_TYPE);

		// THEN the en passant square shares the capture marker
		expect(boardOptions().squareStyles).toEqual({
			e5: SELECTED_SQUARE_STYLE,
			e6: MOVE_DESTINATION_STYLE,
			d6: CAPTURE_DESTINATION_STYLE
		});

		// WHEN the learner clicks the en passant square
		playClick("d6");

		// THEN the capture plays and the line completes
		expect(playMoveSound).toHaveBeenLastCalledWith(SOUND_CAPTURE);
		expect(testSubject.getByRole("heading", { name: DRILL_COMPLETE })).toBeInTheDocument();
	});

	it("marks the castling destinations and castles by click", () => {
		// GIVEN a line where the learner can castle kingside
		vi.useFakeTimers();
		const opening = makeOpening({ pgn: CASTLING_LINE_PGN });
		const { testSubject } = renderRunner({ opening });
		expect(playDrop("e2", "e4")).toBe(true);
		advanceAutoReply();
		expect(playDrop("g1", "f3", WHITE_KNIGHT_TYPE)).toBe(true);
		advanceAutoReply();
		expect(playDrop("f1", "c4", WHITE_BISHOP_TYPE)).toBe(true);
		advanceAutoReply();

		// WHEN the learner selects the king
		playClick("e1", WHITE_KING_TYPE);

		// THEN the castling square is marked as a quiet destination
		expect(boardOptions().squareStyles).toEqual({
			e1: SELECTED_SQUARE_STYLE,
			e2: MOVE_DESTINATION_STYLE,
			f1: MOVE_DESTINATION_STYLE,
			g1: MOVE_DESTINATION_STYLE
		});

		// WHEN the learner clicks g1
		playClick("g1");

		// THEN the castle plays with the move sound and completes the line
		expect(playMoveSound).toHaveBeenLastCalledWith(SOUND_MOVE);
		expect(testSubject.getByRole("heading", { name: DRILL_COMPLETE })).toBeInTheDocument();
	});
});

describe("DrillRunner hints, transposition and lifecycle", () => {
	it("shows a hint arrow and callout clearing previous feedback, then clears on the move", () => {
		// GIVEN a wrong move left feedback on screen
		vi.useFakeTimers();
		const { testSubject } = renderRunner({ opening: makeOpening() });
		expect(testSubject.queryByText(HINT_E4_TEXT)).toBeNull();
		expect(boardOptions().arrows).toEqual([]);
		expect(playDrop("e2", "e3")).toBe(false);
		expect(testSubject.getByText(WRONG_FEEDBACK)).toBeInTheDocument();

		// WHEN the learner asks for the hint
		fireEvent.click(testSubject.getByRole("button", { name: HINT_LABEL }));

		// THEN the error feedback clears and the hint arrow and callout appear
		expect(testSubject.queryByText(WRONG_FEEDBACK)).toBeNull();
		expect(testSubject.getByText(HINT_E4_TEXT)).toBeInTheDocument();
		expect(testSubject.queryByRole("button", { name: HINT_LABEL })).toBeNull();
		expect(boardOptions().arrows).toContainEqual({
			startSquare: "e2",
			endSquare: "e4",
			color: HINT_ARROW_COLOR
		});

		// WHEN the learner plays the theory move
		expect(playDrop("e2", "e4")).toBe(true);

		// THEN the hint and arrow clear and the success feedback shows
		expect(boardOptions().arrows).toEqual([]);
		expect(testSubject.queryByText(HINT_E4_TEXT)).toBeNull();
		expect(testSubject.getByText(CORRECT_FEEDBACK)).toBeInTheDocument();

		// WHEN the opponent reply lands and the hint button returns
		advanceAutoReply();
		expect(testSubject.getByRole("button", { name: HINT_LABEL })).toBeInTheDocument();
		expect(boardOptions().arrows).toEqual([]);
		expect(testSubject.queryByText(/The theory move is/)).toBeNull();
	});

	it("hides the hint callout and arrow when the side changes away from the learner", () => {
		// GIVEN a White session with the hint visible
		const opening = makeOpening();
		const props = makeRunnerProps({ opening });
		const testSubject = render(runnerTree(props));
		fireEvent.click(testSubject.getByRole("button", { name: HINT_LABEL }));
		expect(testSubject.getByText(HINT_E4_TEXT)).toBeInTheDocument();

		// WHEN the side flips to Black without a remount
		testSubject.rerender(runnerTree({ ...props, side: "black" }));

		// THEN the board blocks input and shows no hint for the learner's next move
		expect(testSubject.getByText(PLAYING_AS_BLACK)).toBeInTheDocument();
		expect(boardOptions().allowDragging).toBe(false);
		expect(boardOptions().arrows).toEqual([]);
		expect(testSubject.queryByText(HINT_E4_TEXT)).toBeNull();
		expect(testSubject.queryByRole("button", { name: HINT_LABEL })).toBeNull();

		// WHEN the side flips back to White
		testSubject.rerender(runnerTree({ ...props, side: "white" }));

		// THEN the stored hint shows again
		expect(testSubject.getByText(HINT_E4_TEXT)).toBeInTheDocument();
		expect(boardOptions().arrows).toContainEqual({
			startSquare: "e2",
			endSquare: "e4",
			color: HINT_ARROW_COLOR
		});
	});

	it("shows a transposition note when the position matches another opening", () => {
		// GIVEN an opening list with the current opening, an unrelated line and a transposition
		vi.useFakeTimers();
		const opening = makeOpening();
		const mismatched = makeOpening({
			id: MISMATCH_OPENING_ID,
			name: MISMATCH_OPENING_NAME,
			epd: EPD_MISMATCH
		});
		const transposed = makeOpening({
			id: TRANSPOSITION_OPENING_ID,
			name: TRANSPOSITION_OPENING_NAME,
			epd: EPD_START
		});
		const { testSubject } = renderRunner({
			opening,
			openings: [opening, mismatched, transposed]
		});

		// THEN the note links the matching opening
		expect(testSubject.getByText(TRANSPOSITION_LABEL)).toBeInTheDocument();
		const link = testSubject.getByRole("link", { name: TRANSPOSITION_OPENING_NAME });
		expect(link).toHaveAttribute("href", `${OPENINGS_PATH}/${TRANSPOSITION_OPENING_ID}`);
		expect(link.closest("p")).toHaveTextContent(
			`This position matches ${TRANSPOSITION_OPENING_NAME}.`
		);

		// WHEN the learner plays a move away from the shared position
		expect(playDrop("e2", "e4")).toBe(true);

		// THEN the transposition note disappears
		expect(testSubject.queryByText(TRANSPOSITION_LABEL)).toBeNull();
		expect(testSubject.queryByRole("link", { name: TRANSPOSITION_OPENING_NAME })).toBeNull();
	});

	it("cancels the pending opponent reply when the runner unmounts", () => {
		// GIVEN a gameplay state waiting for the opponent reply
		vi.useFakeTimers();
		const { testSubject } = renderRunner({ opening: makeOpening() });
		expect(playDrop("e2", "e4")).toBe(true);
		expect(playMoveSound).toHaveBeenCalledTimes(1);

		// WHEN the runner unmounts before the delay and time passes
		testSubject.unmount();
		advanceAutoReply();
		advanceAutoReply();

		// THEN the reply never plays
		expect(playMoveSound).toHaveBeenCalledTimes(1);
	});

	it("restores fresh state when the runner remounts under a new key", () => {
		// GIVEN a runner with a wrong attempt on record
		const props = makeRunnerProps({ opening: makeOpening() });
		const testSubject = render(runnerTree(props, "run-1"));
		expect(playDrop("e2", "e3")).toBe(false);
		expect(testSubject.getByText(ATTEMPTS_ONE)).toBeInTheDocument();
		expect(testSubject.getByText(WRONG_FEEDBACK)).toBeInTheDocument();

		// WHEN it remounts under a new key
		testSubject.rerender(runnerTree(props, "run-2"));

		// THEN attempts, feedback and the position reset
		expect(testSubject.queryByText(/Attempts:/)).toBeNull();
		expect(testSubject.queryByText(WRONG_FEEDBACK)).toBeNull();
		expect(testSubject.getByText("Move 1 of 3")).toBeInTheDocument();
		expect(boardOptions().position).toBe(START_FEN);
	});

	it("keeps the mute preference in memory without writing anything to localStorage", () => {
		// GIVEN storage spied before the runner mounts
		const setItem = vi.spyOn(localStorage, "setItem");
		const { testSubject } = renderRunner({ opening: makeOpening() });

		// WHEN the learner plays, errs and mutes the sounds
		expect(playDrop("e2", "e3")).toBe(false);
		fireEvent.click(testSubject.getByRole("button", { name: MUTE_LABEL }));
		expect(setSoundMuted).toHaveBeenCalledWith(true);
		expect(playDrop("e2", "e4")).toBe(true);

		// THEN no opening or SRS progress is persisted
		expect(setItem).not.toHaveBeenCalled();
		setItem.mockRestore();
	});
});
