import { act, fireEvent, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import type { CSSProperties } from "react";
import type { Arrow, PieceDropHandlerArgs, SquareHandlerArgs } from "react-chessboard";
import { MemoryRouter } from "react-router";
import { afterEach, beforeEach, describe, expect, it, vi } from "vite-plus/test";
import { TooltipProvider } from "@/components/ui/tooltip";
import type { PieceGuide } from "@/lib/learn/pieces";
import { PIECE_GUIDE } from "@/lib/learn/pieces";
import { markLessonCompleted } from "@/lib/learn/progress";
import { playMoveSound, readSoundMuted, setSoundMuted, type SoundKind } from "@/lib/learn/sound";
import type { Lesson, LessonMove, LessonStep, PieceKind } from "@/lib/learn/types";
import { renderWithProviders } from "@/test/render";
import { LessonPlayer } from "./player";

const BOARD_TEST_ID = "board-probe";
const AUTO_REPLY_DELAY_MS = 450;
const CHIP_SETTLE_DELAY_MS = 150;
const STEP_LABEL_PATTERN = /^Step \d+ of \d+$/;
const HALF_PROGRESS_WIDTH = "50%";
const FULL_PROGRESS_WIDTH = "100%";

const START_FEN = "rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1";
const AFTER_E4_FEN = "rnbqkbnr/pppppppp/8/8/4P3/8/PPPP1PPP/RNBQKBNR b KQkq - 0 1";
const CAPTURE_FEN = "7k/8/8/3p4/4P3/8/8/7K w - - 0 1";
const AFTER_EXD5_FEN = "7k/8/8/3P4/8/8/8/7K b - - 0 1";
const PROMOTION_FEN = "8/4P3/k7/8/8/8/8/7K w - - 0 1";
const AFTER_PROMOTION_FEN = "4Q3/8/k7/8/8/8/8/7K b - - 0 1";
const ROOKS_FEN = "rr2k3/8/8/8/8/8/8/R3K3 w - - 0 1";
const AFTER_RXA8_FEN = "Rr2k3/8/8/8/8/8/8/4K3 b - - 0 1";
const AFTER_RX_RXA8_FEN = "r3k3/8/8/8/8/8/8/4K3 w - - 0 2";
const QUIET_ROOK_FEN = "k7/8/8/8/8/8/8/K6R w - - 0 1";
const AFTER_RH2_FEN = "k7/8/8/8/8/8/7R/K7 b - - 1 1";
const AFTER_KA7_FEN = "8/k7/8/8/8/8/7R/K7 w - - 2 2";
const AFTER_RH7_FEN = "8/k6R/8/8/8/8/8/K7 b - - 3 2";
const BLACK_TO_MOVE_FEN = "k7/8/8/8/8/8/8/7K b - - 0 1";
const AFTER_KB8_FEN = "1k6/8/8/8/8/8/8/7K w - - 1 2";
const AFTER_KH2_FEN = "1k6/8/8/8/8/8/7K/8 b - - 2 2";
const CHECK_FEN = "k3r3/8/8/8/8/8/8/4KB2 w - - 0 1";
const ARROW_FEN = "7k/8/8/2n5/3K4/8/8/8 w - - 0 1";
const CASTLING_FEN = "r3k2r/8/8/8/8/8/8/R3K2R w KQkq - 0 1";
const AFTER_CASTLE_FEN = "r3k2r/8/8/8/8/8/8/R4RK1 b kq - 1 1";
const CAPTURE_PROMOTION_FEN = "3r3k/4P3/8/8/8/8/8/7K w - - 0 1";

const QUIET_ARROW_COLOR = "#3b82f6";
const CAPTURE_ARROW_COLOR = "#ef4444";
const HINT_ARROW_COLOR = "#c2410c";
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

const FIXTURE_LESSON_ID = "fixture-lesson";
const FIXTURE_TITLE = "Fixture title";
const FIXTURE_SUMMARY = "Fixture summary";
const DEFAULT_PROMPT = "Make the move.";
const DEFAULT_SUCCESS = "Well done.";
const GENERIC_WRONG_FEEDBACK = "That move does not solve this step. Try again.";
const WRONG_MAP_MESSAGE = "That is the wrong square; try again.";
const UNRELATED_WRONG_MESSAGE = "Unrelated wrong move.";
const HINT_ONE = "First hint.";
const HINT_TWO = "Second hint.";
const LESSON_COMPLETE_HEADING = "Lesson complete";
const NEXT_STEP_LABEL = "Next step";
const FINISH_LESSON_LABEL = "Finish lesson";
const CONTINUE_LABEL = "Continue";
const SHOW_HINT_LABEL = "Show hint";
const SHOW_ANOTHER_HINT_LABEL = "Show another hint";
const BACK_TO_LESSONS_LABEL = "Back to lessons";
const MUTE_LABEL = "Mute sounds";
const UNMUTE_LABEL = "Unmute sounds";
const KING_PIECE_LESSON_ID = "piece-king";
const NEXT_KING_LESSON_ID = "piece-queen";
const LAST_LESSON_ID = "strategy-windmill";
const UNKNOWN_LESSON_ID = "unknown-lesson";
const PAWN_PIECE: PieceKind = "pawn";
const KING_PIECE: PieceKind = "king";
const BLACK_PIECE_LESSON_ID = "black-side-fixture";
const INVALID_PIECE = "dragon" as PieceKind;
const WHITE_PAWN_TYPE = "wP";
const WHITE_ROOK_TYPE = "wR";
const BLACK_PAWN_TYPE = "bP";
const WHITE_KING_TYPE = "wK";
const BLACK_KING_TYPE = "bK";
const ESCAPE_KEY = "Escape";
const ENTER_KEY = "Enter";
const KEYDOWN_EVENT = "keydown";

const PIECE_NAV_LABEL = "Pieces";
const MEET_PIECES_LABEL = "Meet the pieces";
const MEET_PIECES_HREF = "/learn/pieces";
const LESSONS_HREF = "/learn";
const BOARD_ORIENTATION_WHITE = "white";
const BOARD_ORIENTATION_BLACK = "black";
const SOUND_MOVE = "move";
const SOUND_CAPTURE = "capture";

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

interface ModuleOverrides {
	pieceLessons: Readonly<Partial<Record<PieceKind, readonly Lesson[]>>> | null;
	guide: readonly PieceGuide[] | null;
}

const probe = vi.hoisted<BoardProbeState>(() => ({ options: null }));
const overrides = vi.hoisted<ModuleOverrides>(() => ({ pieceLessons: null, guide: null }));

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

vi.mock("@/lib/learn/progress", () => ({
	markLessonCompleted: vi.fn<(id: string) => void>()
}));

vi.mock("@/lib/learn/lessons", async (importOriginal) => {
	const actual = await importOriginal<typeof import("@/lib/learn/lessons")>();
	return {
		...actual,
		lessonsForPiece: (piece: PieceKind) =>
			overrides.pieceLessons?.[piece] ?? actual.lessonsForPiece(piece)
	};
});

vi.mock("@/lib/learn/pieces", async (importOriginal) => {
	const actual = await importOriginal<typeof import("@/lib/learn/pieces")>();
	const mocked = { ...actual };
	Object.defineProperty(mocked, "PIECE_GUIDE", {
		get: () => overrides.guide ?? actual.PIECE_GUIDE,
		enumerable: true,
		configurable: true
	});
	return mocked;
});

// Snapshot of the real guide, read before any test overrides the module state.
const REAL_PIECE_GUIDE: readonly PieceGuide[] = PIECE_GUIDE;

function makeStep(overridesStep: Partial<LessonStep> = {}): LessonStep {
	return {
		fen: START_FEN,
		prompt: DEFAULT_PROMPT,
		line: ["e4"],
		success: DEFAULT_SUCCESS,
		...overridesStep
	};
}

function makeLesson(overridesLesson: Partial<Lesson> = {}): Lesson {
	return {
		id: FIXTURE_LESSON_ID,
		title: FIXTURE_TITLE,
		summary: FIXTURE_SUMMARY,
		steps: [makeStep()],
		...overridesLesson
	};
}

function makeSlideStep(overridesStep: Partial<LessonStep> = {}): LessonStep {
	return makeStep({ line: [], ...overridesStep });
}

function makePieceLesson(overridesLesson: Partial<Lesson> = {}): Lesson {
	return makeLesson({
		id: "king-a",
		title: "King A",
		piece: KING_PIECE,
		steps: [makeSlideStep()],
		...overridesLesson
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

function playClick(square: string, pieceType: string | null = null) {
	act(() => {
		boardOptions().onSquareClick({
			piece: pieceType === null ? null : { pieceType },
			square
		});
	});
}

function renderPlayer(lesson: Lesson) {
	return renderWithProviders(<LessonPlayer lesson={lesson} />, { route: `/learn/${lesson.id}` });
}

function playerTree(lesson: Lesson) {
	return (
		<MemoryRouter initialEntries={[`/learn/${lesson.id}`]}>
			<TooltipProvider>
				<LessonPlayer lesson={lesson} />
			</TooltipProvider>
		</MemoryRouter>
	);
}

function completionPanel(testSubject: ReturnType<typeof renderPlayer>) {
	const heading = testSubject.getByRole("heading", { name: LESSON_COMPLETE_HEADING });
	const panel = heading.parentElement?.parentElement;
	if (!panel) throw new Error("Completion panel missing.");
	return within(panel);
}

function stepRevealOf(container: HTMLElement): HTMLElement {
	const board = within(container).getByTestId(BOARD_TEST_ID);
	const reveal = board.closest<HTMLElement>(".reveal");
	if (reveal === null) throw new Error("Step reveal wrapper missing.");
	return reveal;
}

function stepProgressBar(container: HTMLElement): HTMLElement | null {
	return container.querySelector<HTMLElement>('div[aria-hidden="true"] > div[style*="width"]');
}

interface FrameHarness {
	pending: Map<number, FrameRequestCallback>;
	request: ReturnType<typeof vi.fn>;
	cancel: ReturnType<typeof vi.fn>;
	flush: () => void;
}

function stubAnimationFrames(): FrameHarness {
	let nextId = 1;
	const pending = new Map<number, FrameRequestCallback>();
	const request = vi.fn<(callback: FrameRequestCallback) => number>((callback) => {
		const id = nextId++;
		pending.set(id, callback);
		return id;
	});
	const cancel = vi.fn<(id: number) => void>((id) => {
		pending.delete(id);
	});
	vi.stubGlobal("requestAnimationFrame", request);
	vi.stubGlobal("cancelAnimationFrame", cancel);

	function flush() {
		act(() => {
			const callbacks = [...pending.values()];
			pending.clear();
			for (const callback of callbacks) callback(0);
		});
	}

	return { pending, request, cancel, flush };
}

class FakeResizeObserver {
	static instances: FakeResizeObserver[] = [];
	observed: Element[] = [];
	disconnected = false;
	callback: ResizeObserverCallback;

	constructor(callback: ResizeObserverCallback) {
		this.callback = callback;
		FakeResizeObserver.instances.push(this);
	}

	observe(element: Element) {
		this.observed.push(element);
	}

	unobserve() {}

	disconnect() {
		this.disconnected = true;
	}

	trigger() {
		this.callback([], this as unknown as ResizeObserver);
	}
}

interface RectSpec {
	left: number;
	width: number;
}

function stubRect(element: Element, { left, width }: RectSpec) {
	element.getBoundingClientRect = () =>
		({
			x: left,
			y: 0,
			left,
			top: 0,
			width,
			height: 20,
			right: left + width,
			bottom: 20,
			toJSON: () => ({})
		}) as DOMRect;
}

function makeRowScrollable(row: Element, scrollWidth: number, clientWidth: number) {
	Object.defineProperty(row, "scrollWidth", { value: scrollWidth, configurable: true });
	Object.defineProperty(row, "clientWidth", { value: clientWidth, configurable: true });
}

const ROW_SCROLL_WIDTH = 400;
const ROW_CLIENT_WIDTH = 100;
const ROW_LEFT = 10;
const CHIP_LEFT = 160;
const CHIP_WIDTH = 40;
const EXPECTED_SCROLL_OFFSET = CHIP_LEFT - ROW_LEFT - (ROW_CLIENT_WIDTH - CHIP_WIDTH) / 2;

interface FontsRestore {
	restore: () => void;
}

function stubFonts(ready: Promise<unknown>): FontsRestore {
	const descriptor = Object.getOwnPropertyDescriptor(document, "fonts");
	Object.defineProperty(document, "fonts", { value: { ready }, configurable: true });
	return {
		restore: () => {
			if (descriptor) Object.defineProperty(document, "fonts", descriptor);
			else Reflect.deleteProperty(document, "fonts");
		}
	};
}

function deferred(): { promise: Promise<void>; resolve: () => void } {
	let resolve = () => {};
	const promise = new Promise<void>((done) => {
		resolve = done;
	});
	return { promise, resolve };
}

const userWithTimers = () => userEvent.setup({ advanceTimers: vi.advanceTimersByTime });

let fontsRestore: FontsRestore | null = null;

beforeEach(() => {
	probe.options = null;
	overrides.pieceLessons = null;
	overrides.guide = null;
	FakeResizeObserver.instances = [];
	vi.mocked(readSoundMuted).mockReturnValue(false);
	vi.mocked(playMoveSound).mockClear();
	vi.mocked(setSoundMuted).mockClear();
	vi.mocked(markLessonCompleted).mockClear();
});

afterEach(() => {
	fontsRestore?.restore();
	fontsRestore = null;
	vi.unstubAllGlobals();
});

describe("LessonPlayer header and shell", () => {
	it("renders the plain header, shows progress and toggles the muted preference", async () => {
		// GIVEN a lesson without a piece and sound initially unmuted
		const user = userEvent.setup();
		const testSubject = renderPlayer(makeLesson());

		// THEN the plain title and summary render without the piece nav
		expect(testSubject.getByRole("heading", { name: FIXTURE_TITLE })).toBeInTheDocument();
		expect(testSubject.getByText(FIXTURE_SUMMARY)).toBeInTheDocument();
		expect(testSubject.queryByRole("navigation")).toBeNull();
		expect(testSubject.getByRole("link", { name: BACK_TO_LESSONS_LABEL })).toHaveAttribute(
			"href",
			LESSONS_HREF
		);
		expect(testSubject.getByText("Step 1 of 1")).toBeInTheDocument();

		// WHEN the learner mutes the sounds
		const muteButton = testSubject.getByRole("button", { name: MUTE_LABEL });
		expect(muteButton).toHaveAttribute("aria-pressed", "false");
		await user.click(muteButton);

		// THEN the preference is stored and the control flips
		expect(setSoundMuted).toHaveBeenCalledWith(true);
		expect(testSubject.getByRole("button", { name: UNMUTE_LABEL })).toHaveAttribute(
			"aria-pressed",
			"true"
		);

		// WHEN the learner unmutes again
		await user.click(testSubject.getByRole("button", { name: UNMUTE_LABEL }));

		// THEN the preference flips back
		expect(setSoundMuted).toHaveBeenLastCalledWith(false);
		expect(testSubject.getByRole("button", { name: MUTE_LABEL })).toHaveAttribute(
			"aria-pressed",
			"false"
		);
	});

	it("starts muted when the stored preference is muted", async () => {
		// GIVEN a stored muted preference
		vi.mocked(readSoundMuted).mockReturnValue(true);
		const user = userEvent.setup();
		const testSubject = renderPlayer(makeLesson());

		// THEN the control reads as pressed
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

	it("renders the piece guide, value badge and piece switcher for a piece lesson", () => {
		// GIVEN the real king lesson
		const lesson = makePieceLesson({
			id: KING_PIECE_LESSON_ID,
			title: "The king",
			summary: "King summary."
		});
		const guide = REAL_PIECE_GUIDE.find((entry) => entry.kind === KING_PIECE);
		if (!guide) throw new Error("King guide missing.");

		// WHEN it renders
		const testSubject = renderPlayer(lesson);

		// THEN the heading, badge and guide cards describe the king
		expect(testSubject.getByRole("heading", { name: lesson.title })).toBeInTheDocument();
		expect(testSubject.getByText(guide.valueLabel)).toBeInTheDocument();
		expect(testSubject.getByText(lesson.summary)).toBeInTheDocument();
		expect(testSubject.getByText("How it moves")).toBeInTheDocument();
		expect(testSubject.getByText("How it captures")).toBeInTheDocument();
		expect(testSubject.getByText(guide.moves)).toBeInTheDocument();
		expect(testSubject.getByText(guide.captures)).toBeInTheDocument();

		// THEN the piece switcher marks the active piece and links every piece
		const nav = testSubject.getByRole("navigation", { name: PIECE_NAV_LABEL });
		const activeLink = within(nav).getByRole("link", { name: guide.name });
		expect(activeLink).toHaveAttribute("aria-current", "page");
		expect(activeLink).toHaveAttribute("href", `/learn/${KING_PIECE_LESSON_ID}`);
		expect(activeLink.className).toContain("border-primary");
		const inactiveLink = within(nav).getByRole("link", { name: "Pawn" });
		expect(inactiveLink).not.toHaveAttribute("aria-current");
		expect(inactiveLink.className).toContain("border-border");
		expect(within(nav).getByRole("link", { name: MEET_PIECES_LABEL })).toHaveAttribute(
			"href",
			MEET_PIECES_HREF
		);
		expect(testSubject.queryByRole("navigation", { name: "King lessons" })).toBeNull();
	});

	it("renders the second lesson nav, skips pieces without lessons and falls back to the piece kind name", () => {
		// GIVEN a king lesson whose piece has two lessons, a pawn lesson, and a guide missing the pawn entry
		const kingA = makePieceLesson({
			id: "king-a",
			title: "King A",
			steps: [makeSlideStep()]
		});
		const kingB = makePieceLesson({
			id: "king-b",
			title: "King B",
			steps: [makeSlideStep()]
		});
		const pawnLesson: Lesson = {
			id: "pawn-only",
			title: "Pawn only",
			summary: "Pawn summary.",
			piece: PAWN_PIECE,
			steps: [makeSlideStep()]
		};
		overrides.pieceLessons = {
			[KING_PIECE]: [kingA, kingB],
			[PAWN_PIECE]: [pawnLesson],
			queen: [],
			rook: [],
			bishop: [],
			knight: []
		};
		overrides.guide = REAL_PIECE_GUIDE.filter((entry) => entry.kind !== PAWN_PIECE);

		// WHEN the first king lesson renders
		const testSubject = renderPlayer(kingA);

		// THEN the pieces without lessons are skipped and the unguided pawn falls back to its kind
		const pieceNav = testSubject.getByRole("navigation", { name: PIECE_NAV_LABEL });
		expect(within(pieceNav).getByRole("link", { name: PAWN_PIECE })).toHaveAttribute(
			"href",
			"/learn/pawn-only"
		);
		expect(within(pieceNav).queryByRole("link", { name: "Queen" })).toBeNull();
		expect(within(pieceNav).getByRole("link", { name: "King" })).toHaveAttribute(
			"aria-current",
			"page"
		);

		// THEN the second nav lists both king lessons and marks the active one
		const lessonsNav = testSubject.getByRole("navigation", { name: "King lessons" });
		const activeLesson = within(lessonsNav).getByRole("link", { name: "King A" });
		expect(activeLesson).toHaveAttribute("aria-current", "page");
		expect(activeLesson).toHaveAttribute("href", "/learn/king-a");
		const inactiveLesson = within(lessonsNav).getByRole("link", { name: "King B" });
		expect(inactiveLesson).not.toHaveAttribute("aria-current");
		expect(inactiveLesson).toHaveAttribute("href", "/learn/king-b");
	});

	it("renders the plain header when a piece kind has no guide entry", () => {
		// GIVEN a lesson with an unknown piece kind
		const lesson = makeLesson({ piece: INVALID_PIECE });

		// WHEN it renders
		const testSubject = renderPlayer(lesson);

		// THEN the plain header renders without piece nav
		expect(testSubject.getByRole("heading", { name: FIXTURE_TITLE })).toBeInTheDocument();
		expect(testSubject.queryByRole("navigation")).toBeNull();
	});

	it("renders the empty state when the lesson has no steps", () => {
		// GIVEN a lesson with zero steps
		const lesson = makeLesson({ steps: [] });

		// WHEN it renders
		const testSubject = renderPlayer(lesson);

		// THEN the empty state explains the gap and links back
		expect(testSubject.getByText("This lesson has no steps yet")).toBeInTheDocument();
		expect(testSubject.getByRole("link", { name: BACK_TO_LESSONS_LABEL })).toHaveAttribute(
			"href",
			LESSONS_HREF
		);
		expect(testSubject.queryByTestId(BOARD_TEST_ID)).toBeNull();
	});

	it("renders the empty state when the step index is past the lesson steps", async () => {
		// GIVEN a two-slide lesson advanced to its second step
		const user = userEvent.setup();
		const fullLesson = makeLesson({
			steps: [
				makeSlideStep({ success: "First slide." }),
				makeSlideStep({ success: "Second slide." })
			]
		});
		const testSubject = renderPlayer(fullLesson);
		await user.click(testSubject.getByRole("button", { name: CONTINUE_LABEL }));
		expect(testSubject.getByText("Second slide.")).toBeInTheDocument();
		expect(testSubject.queryByText(STEP_LABEL_PATTERN)).toBeNull();

		// WHEN the lesson is replaced by a shorter one
		const shorterLesson = makeLesson({ steps: [makeSlideStep()] });
		testSubject.rerender(playerTree(shorterLesson));

		// THEN the player falls back to the empty state
		expect(testSubject.getByText("This lesson has no steps yet")).toBeInTheDocument();
	});
});

describe("LessonPlayer reveal", () => {
	it("reveals the step on the next animation frame and cancels the frame on unmount", () => {
		// GIVEN animation frames are controllable
		const frames = stubAnimationFrames();
		const testSubject = renderPlayer(makeLesson());

		// THEN the step starts hidden and shows on the queued frame
		const reveal = stepRevealOf(testSubject.container);
		expect(reveal).toHaveAttribute("data-visible", "false");
		frames.flush();
		expect(reveal).toHaveAttribute("data-visible", "true");

		// WHEN a frame is pending and the player unmounts
		fireEvent(window, new Event("resize"));
		const pendingBefore = [...frames.pending.keys()];
		expect(pendingBefore.length).toBeGreaterThan(0);
		testSubject.unmount();

		// THEN every pending frame is cancelled
		for (const frameId of pendingBefore) {
			expect(frames.cancel).toHaveBeenCalledWith(frameId);
		}
	});

	it("starts visible when animation frames are unavailable", () => {
		// GIVEN requestAnimationFrame is undefined
		vi.useFakeTimers();
		vi.stubGlobal("requestAnimationFrame", undefined);
		const testSubject = renderPlayer(makePieceLesson());

		// THEN the step reveal is visible immediately
		expect(stepRevealOf(testSubject.container)).toHaveAttribute("data-visible", "true");

		// WHEN the settle timer fires nothing schedules an animation frame
		act(() => {
			vi.advanceTimersByTime(CHIP_SETTLE_DELAY_MS);
		});
		testSubject.unmount();
	});
});

describe("LessonPlayer environment guards", () => {
	it("skips the fonts hook when document is unavailable", () => {
		// GIVEN a mounted piece player and document disappears before the effect re-runs
		const realDocument = document;
		const frames = stubAnimationFrames();
		const first = makePieceLesson({ id: "king-a" });
		const second = makePieceLesson({ id: "king-b" });
		const testSubject = renderPlayer(first);
		frames.flush();
		vi.stubGlobal("document", undefined);

		// WHEN the lesson switches so the layout effect runs again
		try {
			testSubject.rerender(playerTree(second));
		} finally {
			vi.stubGlobal("document", realDocument);
		}
		frames.flush();

		// THEN the header still renders
		expect(stepRevealOf(testSubject.container)).toHaveAttribute("data-visible", "true");
		testSubject.unmount();
	});
});

describe("LessonPlayer chip row centering", () => {
	it("centers both active chips on resize, observer, settle timer and font load", async () => {
		// GIVEN a piece lesson with two lessons, controllable frames, observer and fonts
		vi.useFakeTimers();
		vi.stubGlobal("ResizeObserver", FakeResizeObserver);
		const frames = stubAnimationFrames();
		const fonts = deferred();
		fontsRestore = stubFonts(fonts.promise);
		const kingA = makePieceLesson({ id: "king-a", title: "King A" });
		const kingB = makePieceLesson({ id: "king-b", title: "King B" });
		overrides.pieceLessons = { [KING_PIECE]: [kingA, kingB] };
		const testSubject = renderPlayer(kingA);
		const pieceNav = testSubject.getByRole("navigation", { name: PIECE_NAV_LABEL });
		const lessonsNav = testSubject.getByRole("navigation", { name: "King lessons" });
		const pieceChip = within(pieceNav).getByRole("link", { name: "King" });
		const lessonChip = within(lessonsNav).getByRole("link", { name: "King A" });
		makeRowScrollable(pieceNav, ROW_SCROLL_WIDTH, ROW_CLIENT_WIDTH);
		makeRowScrollable(lessonsNav, ROW_SCROLL_WIDTH, ROW_CLIENT_WIDTH);
		stubRect(pieceNav, { left: ROW_LEFT, width: ROW_CLIENT_WIDTH });
		stubRect(lessonsNav, { left: ROW_LEFT, width: ROW_CLIENT_WIDTH });
		stubRect(pieceChip, { left: CHIP_LEFT, width: CHIP_WIDTH });
		stubRect(lessonChip, { left: CHIP_LEFT, width: CHIP_WIDTH });
		pieceNav.scrollLeft = 0;
		lessonsNav.scrollLeft = 0;

		// WHEN the initial frame runs
		frames.flush();

		// THEN both rows scroll their active chip to the center
		expect(pieceNav.scrollLeft).toBe(EXPECTED_SCROLL_OFFSET);
		expect(lessonsNav.scrollLeft).toBe(EXPECTED_SCROLL_OFFSET);

		// THEN the resize observer watches both rows
		expect(FakeResizeObserver.instances).toHaveLength(1);
		const observer = FakeResizeObserver.instances[0];
		if (!observer) throw new Error("Observer missing.");
		expect(observer.observed).toEqual([pieceNav, lessonsNav]);

		// WHEN two resizes fire before the frame runs
		pieceNav.scrollLeft = 0;
		lessonsNav.scrollLeft = 0;
		const requestsBefore = frames.request.mock.calls.length;
		fireEvent(window, new Event("resize"));
		fireEvent(window, new Event("resize"));
		expect(frames.request.mock.calls.length).toBe(requestsBefore + 1);
		frames.flush();

		// THEN only one frame was scheduled and it recenters both rows
		expect(pieceNav.scrollLeft).toBe(EXPECTED_SCROLL_OFFSET);
		expect(lessonsNav.scrollLeft).toBe(EXPECTED_SCROLL_OFFSET);

		// WHEN the observer reports a layout change
		pieceNav.scrollLeft = 0;
		lessonsNav.scrollLeft = 0;
		act(() => {
			observer.trigger();
		});
		frames.flush();

		// THEN the rows recenter again
		expect(pieceNav.scrollLeft).toBe(EXPECTED_SCROLL_OFFSET);

		// WHEN the settle timer fires
		pieceNav.scrollLeft = 0;
		act(() => {
			vi.advanceTimersByTime(CHIP_SETTLE_DELAY_MS);
		});
		frames.flush();

		// THEN the rows recenter once more
		expect(pieceNav.scrollLeft).toBe(EXPECTED_SCROLL_OFFSET);

		// WHEN the fonts finish loading
		pieceNav.scrollLeft = 0;
		await act(async () => {
			fonts.resolve();
			await fonts.promise;
		});
		frames.flush();

		// THEN the rows recenter after the fonts are ready
		expect(pieceNav.scrollLeft).toBe(EXPECTED_SCROLL_OFFSET);

		// WHEN the player unmounts with a frame pending
		fireEvent(window, new Event("resize"));
		const scheduled = [...frames.pending.keys()];
		testSubject.unmount();

		// THEN the observer disconnects and the pending frame is cancelled
		expect(observer.disconnected).toBe(true);
		for (const frameId of scheduled) {
			expect(frames.cancel).toHaveBeenCalledWith(frameId);
		}
	});

	it("does not schedule a frame when fonts resolve after unmount", async () => {
		// GIVEN fonts that resolve only after unmount
		vi.stubGlobal("ResizeObserver", FakeResizeObserver);
		const frames = stubAnimationFrames();
		const fonts = deferred();
		fontsRestore = stubFonts(fonts.promise);
		const testSubject = renderPlayer(makePieceLesson());
		testSubject.unmount();
		const requestsBefore = frames.request.mock.calls.length;

		// WHEN the fonts resolve
		await act(async () => {
			fonts.resolve();
			await fonts.promise;
		});

		// THEN no new frame is scheduled
		expect(frames.request.mock.calls.length).toBe(requestsBefore);
	});

	it("skips centering when rows are not scrollable or absent, without a ResizeObserver", () => {
		// GIVEN no ResizeObserver, no fonts and a piece lesson without a second lesson nav
		vi.useFakeTimers();
		vi.stubGlobal("ResizeObserver", undefined);
		Reflect.deleteProperty(document, "fonts");
		const frames = stubAnimationFrames();
		const kingA = makePieceLesson({ id: "king-a", title: "King A" });
		overrides.pieceLessons = { [KING_PIECE]: [kingA] };

		// WHEN it renders and the queued frame runs
		const testSubject = renderPlayer(kingA);
		frames.flush();

		// THEN the non-scrollable piece row and the missing lesson row are skipped
		const pieceNav = testSubject.getByRole("navigation", { name: PIECE_NAV_LABEL });
		expect(pieceNav.scrollLeft).toBe(0);
		expect(testSubject.queryByRole("navigation", { name: "King lessons" })).toBeNull();

		// WHEN the settle timer fires
		act(() => {
			vi.advanceTimersByTime(CHIP_SETTLE_DELAY_MS);
		});
		frames.flush();

		// THEN the rows are still untouched
		expect(pieceNav.scrollLeft).toBe(0);
		testSubject.unmount();
	});

	it("skips a scrollable row that has no active chip", () => {
		// GIVEN the active lesson is not among the piece's lessons and the second row is scrollable
		const frames = stubAnimationFrames();
		const otherOne = makePieceLesson({ id: "other-1", title: "Other one" });
		const otherTwo = makePieceLesson({ id: "other-2", title: "Other two" });
		overrides.pieceLessons = { [KING_PIECE]: [otherOne, otherTwo] };
		const lesson = makePieceLesson({ id: "king-a", title: "King A" });
		const testSubject = renderPlayer(lesson);
		const pieceNav = testSubject.getByRole("navigation", { name: PIECE_NAV_LABEL });
		const lessonsNav = testSubject.getByRole("navigation", { name: "King lessons" });
		const pieceChip = within(pieceNav).getByRole("link", { name: "King" });
		makeRowScrollable(pieceNav, ROW_SCROLL_WIDTH, ROW_CLIENT_WIDTH);
		makeRowScrollable(lessonsNav, ROW_SCROLL_WIDTH, ROW_CLIENT_WIDTH);
		stubRect(pieceNav, { left: ROW_LEFT, width: ROW_CLIENT_WIDTH });
		stubRect(lessonsNav, { left: ROW_LEFT, width: ROW_CLIENT_WIDTH });
		stubRect(pieceChip, { left: CHIP_LEFT, width: CHIP_WIDTH });
		expect(lessonsNav.querySelector('[aria-current="page"]')).toBeNull();

		// WHEN the frame runs
		frames.flush();

		// THEN the row with the active chip centers and the other row stays put
		expect(pieceNav.scrollLeft).toBe(EXPECTED_SCROLL_OFFSET);
		expect(lessonsNav.scrollLeft).toBe(0);
	});
});

describe("LessonPlayer board and moves", () => {
	it("shows the board orientation, draggable pieces and diagram arrows", () => {
		// GIVEN a step with moves highlighted from a square
		const lesson = makeLesson({ steps: [makeStep({ fen: ARROW_FEN, movesFrom: "d4", line: [] })] });

		// WHEN it renders
		renderPlayer(lesson);

		// THEN the board points at the learner and highlights quiet and capture arrows
		const options = boardOptions();
		expect(options.position).toBe(ARROW_FEN);
		expect(options.boardOrientation).toBe(BOARD_ORIENTATION_WHITE);
		expect(options.allowDragging).toBe(false);
		expect(options.arrows).toContainEqual({
			startSquare: "d4",
			endSquare: "c5",
			color: CAPTURE_ARROW_COLOR
		});
		expect(options.arrows).toContainEqual({
			startSquare: "d4",
			endSquare: "d5",
			color: QUIET_ARROW_COLOR
		});
	});

	it("only lets the side to move drag its own pieces", () => {
		// GIVEN a white-to-move step
		renderPlayer(makeLesson());

		// THEN white pieces are draggable and black pieces are not
		const options = boardOptions();
		expect(options.canDragPiece({ piece: { pieceType: WHITE_PAWN_TYPE } })).toBe(true);
		expect(options.canDragPiece({ piece: { pieceType: BLACK_PAWN_TYPE } })).toBe(false);
	});

	it("accepts a correct move, records completion on the last step and shows the completion panel", async () => {
		// GIVEN a two-step lesson
		const user = userEvent.setup();
		const lesson = makeLesson({
			steps: [
				makeStep({ success: "Pawn moved." }),
				makeStep({
					fen: CAPTURE_FEN,
					prompt: "Capture the pawn.",
					line: ["exd5"],
					success: "Pawn captured."
				})
			]
		});
		const testSubject = renderPlayer(lesson);

		// WHEN the learner plays the first move correctly
		expect(playDrop("e2", "e4")).toBe(true);

		// THEN the sound plays, the board advances and the solution appears
		expect(playMoveSound).toHaveBeenCalledWith(SOUND_MOVE);
		expect(boardOptions().position).toBe(AFTER_E4_FEN);
		expect(testSubject.getByText("Pawn moved.")).toBeInTheDocument();
		expect(testSubject.queryByText(/Attempts:/)).toBeNull();

		// WHEN the learner moves to the next step
		await user.click(testSubject.getByRole("button", { name: NEXT_STEP_LABEL }));

		// THEN the second step starts fresh
		expect(testSubject.getByText("Step 2 of 2")).toBeInTheDocument();
		expect(boardOptions().position).toBe(CAPTURE_FEN);
		expect(testSubject.queryByText("Pawn moved.")).toBeNull();

		// WHEN the learner solves the last step
		expect(playDrop("e4", "d5")).toBe(true);

		// THEN the capture sound plays and the lesson is marked complete
		expect(playMoveSound).toHaveBeenLastCalledWith(SOUND_CAPTURE);
		expect(boardOptions().position).toBe(AFTER_EXD5_FEN);
		expect(markLessonCompleted).toHaveBeenCalledWith(lesson.id);
		expect(testSubject.getByRole("button", { name: FINISH_LESSON_LABEL })).toBeInTheDocument();

		// WHEN the learner finishes the lesson
		await user.click(testSubject.getByRole("button", { name: FINISH_LESSON_LABEL }));

		// THEN the completion panel shows the last success message
		expect(testSubject.getByRole("heading", { name: LESSON_COMPLETE_HEADING })).toBeInTheDocument();
		expect(testSubject.getByText("Pawn captured.")).toBeInTheDocument();
		expect(testSubject.queryByTestId(BOARD_TEST_ID)).toBeNull();
		expect(markLessonCompleted).toHaveBeenCalledWith(lesson.id);
	});

	it("accepts an alternative move from a token list", () => {
		// GIVEN a step that accepts several king moves
		const lesson = makeLesson({
			steps: [makeStep({ fen: CHECK_FEN, line: [["Kd1", "Kd2", "Kf2"]] })]
		});
		renderPlayer(lesson);

		// WHEN the learner plays the second alternative
		expect(playDrop("e1", "d2")).toBe(true);

		// THEN the step is solved
		expect(boardOptions().position).not.toBe(CHECK_FEN);
		expect(playMoveSound).toHaveBeenCalledWith(SOUND_MOVE);
	});

	it("accepts a promotion move", () => {
		// GIVEN a promotion step asking for a queen
		const lesson = makeLesson({ steps: [makeStep({ fen: PROMOTION_FEN, line: ["e8=Q"] })] });
		renderPlayer(lesson);

		// WHEN the pawn reaches the last rank
		expect(playDrop("e7", "e8")).toBe(true);

		// THEN the queen is on e8 and the move sound plays
		expect(boardOptions().position).toBe(AFTER_PROMOTION_FEN);
		expect(playMoveSound).toHaveBeenCalledWith(SOUND_MOVE);
	});

	it("rejects missing targets, same-square drops and wrong moves with feedback and attempts", () => {
		// GIVEN a capture step with a wrong-move explanation
		const lesson = makeLesson({
			steps: [
				makeStep({
					fen: CAPTURE_FEN,
					line: ["exd5"],
					wrong: { e5: WRONG_MAP_MESSAGE },
					success: "Captured."
				})
			]
		});
		const testSubject = renderPlayer(lesson);

		// WHEN the drop has no target or the same square
		expect(playDrop("e4", null)).toBe(false);
		expect(playDrop("e4", "e4")).toBe(false);

		// THEN nothing is counted or played
		expect(playMoveSound).not.toHaveBeenCalled();
		expect(testSubject.queryByText(/Attempts:/)).toBeNull();

		// WHEN the learner makes an illegal move
		expect(playDrop("e4", "e6")).toBe(false);

		// THEN the generic feedback appears and one attempt is counted
		expect(testSubject.getByText(GENERIC_WRONG_FEEDBACK)).toBeInTheDocument();
		expect(testSubject.getByText("Attempts: 1")).toBeInTheDocument();

		// WHEN the learner makes a legal but wrong move listed in the wrong map
		expect(playDrop("e4", "e5")).toBe(false);

		// THEN the specific explanation replaces the feedback and attempts grow
		expect(testSubject.getByText(WRONG_MAP_MESSAGE)).toBeInTheDocument();
		expect(testSubject.queryByText(GENERIC_WRONG_FEEDBACK)).toBeNull();
		expect(testSubject.getByText("Attempts: 2")).toBeInTheDocument();
		expect(playMoveSound).not.toHaveBeenCalled();

		// WHEN the learner then plays the correct move
		expect(playDrop("e4", "d5")).toBe(true);

		// THEN feedback and attempts clear and the step solves
		expect(playMoveSound).toHaveBeenCalledWith(SOUND_CAPTURE);
		expect(testSubject.getByText("Captured.")).toBeInTheDocument();
		expect(testSubject.queryByText(WRONG_MAP_MESSAGE)).toBeNull();
		expect(testSubject.queryByText(/Attempts:/)).toBeNull();
	});

	it("falls back to generic feedback when a wrong map does not name the wrong move", () => {
		// GIVEN a step whose wrong map describes an unrelated move
		const lesson = makeLesson({
			steps: [
				makeStep({
					fen: CAPTURE_FEN,
					line: ["exd5"],
					wrong: { Ra8: UNRELATED_WRONG_MESSAGE }
				})
			]
		});
		const testSubject = renderPlayer(lesson);

		// WHEN the learner plays another legal wrong move
		expect(playDrop("e4", "e5")).toBe(false);

		// THEN the generic feedback is shown
		expect(testSubject.getByText(GENERIC_WRONG_FEEDBACK)).toBeInTheDocument();
		expect(testSubject.queryByText(UNRELATED_WRONG_MESSAGE)).toBeNull();
	});

	it("freezes the black-side orientation and handles a quiet opponent reply", async () => {
		// GIVEN a step where black moves first and white replies quietly
		vi.useFakeTimers({ shouldAdvanceTime: true });
		const user = userWithTimers();
		const lesson = makeLesson({
			id: BLACK_PIECE_LESSON_ID,
			steps: [
				makeStep({
					fen: BLACK_TO_MOVE_FEN,
					line: ["Kb8", "Kh2"],
					success: "Both kings moved."
				})
			]
		});
		const testSubject = renderPlayer(lesson);

		// THEN the board is oriented for black and only black pieces can drag
		const initial = boardOptions();
		expect(initial.boardOrientation).toBe(BOARD_ORIENTATION_BLACK);
		expect(initial.canDragPiece({ piece: { pieceType: BLACK_KING_TYPE } })).toBe(true);
		expect(initial.canDragPiece({ piece: { pieceType: WHITE_KING_TYPE } })).toBe(false);

		// WHEN black moves
		expect(playDrop("a8", "b8", BLACK_KING_TYPE)).toBe(true);

		// THEN the board waits for the reply, keeps its orientation and blocks input
		expect(boardOptions().position).toBe(AFTER_KB8_FEN);
		expect(boardOptions().boardOrientation).toBe(BOARD_ORIENTATION_BLACK);
		expect(boardOptions().allowDragging).toBe(false);
		expect(boardOptions().canDragPiece({ piece: { pieceType: WHITE_KING_TYPE } })).toBe(false);
		expect(playDrop("b8", "a8", BLACK_KING_TYPE)).toBe(false);
		expect(playMoveSound).toHaveBeenCalledTimes(1);

		// WHEN the auto-reply delay elapses
		act(() => {
			vi.advanceTimersByTime(AUTO_REPLY_DELAY_MS);
		});

		// THEN the reply plays, the step solves and the last step marks completion
		expect(boardOptions().position).toBe(AFTER_KH2_FEN);
		expect(playMoveSound).toHaveBeenCalledTimes(2);
		expect(playMoveSound).toHaveBeenLastCalledWith(SOUND_MOVE);
		expect(testSubject.getByText("Both kings moved.")).toBeInTheDocument();
		expect(markLessonCompleted).toHaveBeenCalledWith(lesson.id);

		// WHEN the learner finishes
		await user.click(testSubject.getByRole("button", { name: FINISH_LESSON_LABEL }));

		// THEN the completion panel has no next lesson for an unknown id
		expect(testSubject.getByRole("heading", { name: LESSON_COMPLETE_HEADING })).toBeInTheDocument();
		expect(testSubject.queryByRole("link", { name: /Next lesson:/ })).toBeNull();
	});

	it("plays an opponent capture reply on a multi-move line", () => {
		// GIVEN a line where the black rook recaptures
		vi.useFakeTimers();
		const lesson = makeLesson({
			steps: [makeStep({ fen: ROOKS_FEN, line: ["Rxa8", "Rxa8"], success: "Rooks traded." })]
		});
		const testSubject = renderPlayer(lesson);

		// WHEN white captures on a8
		expect(playDrop("a1", "a8")).toBe(true);

		// THEN the capture sound plays and the board waits for black
		expect(playMoveSound).toHaveBeenCalledWith(SOUND_CAPTURE);
		expect(boardOptions().position).toBe(AFTER_RXA8_FEN);
		expect(boardOptions().boardOrientation).toBe(BOARD_ORIENTATION_WHITE);
		expect(testSubject.queryByText("Rooks traded.")).toBeNull();

		// WHEN the reply delay elapses
		act(() => {
			vi.advanceTimersByTime(AUTO_REPLY_DELAY_MS);
		});

		// THEN the black recapture resolves the step with a capture sound
		expect(boardOptions().position).toBe(AFTER_RX_RXA8_FEN);
		expect(playMoveSound).toHaveBeenCalledTimes(2);
		expect(playMoveSound).toHaveBeenLastCalledWith(SOUND_CAPTURE);
		expect(testSubject.getByText("Rooks traded.")).toBeInTheDocument();
		expect(markLessonCompleted).toHaveBeenCalledWith(lesson.id);
	});

	it("continues a three-ply line after the opponent reply", () => {
		// GIVEN a line where the learner moves twice around an opponent reply
		vi.useFakeTimers();
		const lesson = makeLesson({
			steps: [
				makeStep({
					fen: QUIET_ROOK_FEN,
					line: ["Rh2", "Ka7", "Rh7+"],
					success: "Rook up."
				})
			]
		});
		const testSubject = renderPlayer(lesson);

		// WHEN the learner plays the first move
		expect(playDrop("h1", "h2")).toBe(true);
		expect(boardOptions().position).toBe(AFTER_RH2_FEN);

		// WHEN the opponent reply arrives
		act(() => {
			vi.advanceTimersByTime(AUTO_REPLY_DELAY_MS);
		});

		// THEN the step stays open and waits for the learner's next move
		expect(boardOptions().position).toBe(AFTER_KA7_FEN);
		expect(testSubject.queryByText("Rook up.")).toBeNull();
		expect(boardOptions().allowDragging).toBe(true);
		expect(testSubject.getByRole("button", { name: SHOW_HINT_LABEL })).toBeInTheDocument();

		// WHEN the learner plays the final move
		expect(playDrop("h2", "h7")).toBe(true);

		// THEN the step solves and the lesson is completed
		expect(boardOptions().position).toBe(AFTER_RH7_FEN);
		expect(testSubject.getByText("Rook up.")).toBeInTheDocument();
		expect(playMoveSound).toHaveBeenLastCalledWith(SOUND_MOVE);
		expect(markLessonCompleted).toHaveBeenCalledWith(lesson.id);
	});

	it("does not complete the lesson when a non-last step is solved by the opponent reply", async () => {
		// GIVEN a two-step lesson whose first step ends on the opponent reply
		vi.useFakeTimers({ shouldAdvanceTime: true });
		const user = userWithTimers();
		const lesson = makeLesson({
			steps: [
				makeStep({ fen: QUIET_ROOK_FEN, line: ["Rh2", "Ka7"], success: "Step done." }),
				makeSlideStep({ success: "Slide point." })
			]
		});
		const testSubject = renderPlayer(lesson);

		// WHEN the learner moves and the reply arrives
		expect(playDrop("h1", "h2")).toBe(true);
		act(() => {
			vi.advanceTimersByTime(AUTO_REPLY_DELAY_MS);
		});

		// THEN the first step solves without marking the lesson complete
		expect(testSubject.getByText("Step done.")).toBeInTheDocument();
		expect(markLessonCompleted).not.toHaveBeenCalled();

		// WHEN the learner advances and finishes the last step
		await user.click(testSubject.getByRole("button", { name: NEXT_STEP_LABEL }));
		expect(testSubject.getByText("Slide point.")).toBeInTheDocument();
		expect(testSubject.queryByText(STEP_LABEL_PATTERN)).toBeNull();
		await user.click(testSubject.getByRole("button", { name: CONTINUE_LABEL }));

		// THEN the lesson is marked complete and the completion panel shows
		expect(markLessonCompleted).toHaveBeenCalledWith(lesson.id);
		expect(testSubject.getByRole("heading", { name: LESSON_COMPLETE_HEADING })).toBeInTheDocument();
	});

	it("rejects a drop when the pending line entry has disappeared", () => {
		// GIVEN a step whose accepted line shrinks after rendering
		const lineState: { value: readonly LessonMove[] } = { value: ["e4"] };
		const step: LessonStep = {
			...makeStep(),
			get line() {
				return lineState.value;
			}
		};
		const lesson = makeLesson({ steps: [step] });
		const testSubject = renderPlayer(lesson);

		// WHEN the line empties and the learner tries the move
		lineState.value = [];
		expect(playDrop("e2", "e4")).toBe(false);

		// THEN no sound, feedback or attempt is recorded
		expect(playMoveSound).not.toHaveBeenCalled();
		expect(testSubject.queryByText(/Attempts:/)).toBeNull();
	});

	it("ignores a pending reply once the player unmounts", () => {
		// GIVEN a step waiting on an opponent reply
		vi.useFakeTimers();
		const lesson = makeLesson({ steps: [makeStep({ fen: ROOKS_FEN, line: ["Rxa8", "Rxa8"] })] });
		const testSubject = renderPlayer(lesson);
		expect(playDrop("a1", "a8")).toBe(true);

		// WHEN the player unmounts before the delay and time passes
		testSubject.unmount();
		act(() => {
			vi.advanceTimersByTime(AUTO_REPLY_DELAY_MS * 2);
		});

		// THEN the reply never plays
		expect(playMoveSound).toHaveBeenCalledTimes(1);
		expect(markLessonCompleted).not.toHaveBeenCalled();
	});

	it.each([
		{ label: "missing reply entry", reply: undefined },
		{ label: "empty alternatives", reply: [] },
		{ label: "illegal reply", reply: "Qa1" }
	])("leaves the step waiting when the opponent $label cannot play", ({ reply }) => {
		// GIVEN a line whose opponent reply cannot be played
		vi.useFakeTimers();
		const line: LessonMove[] = ["Rxa8", reply as unknown as LessonMove];
		const lesson = makeLesson({ steps: [makeStep({ fen: ROOKS_FEN, line })] });
		const testSubject = renderPlayer(lesson);

		// WHEN white captures and the reply delay elapses
		expect(playDrop("a1", "a8")).toBe(true);
		act(() => {
			vi.advanceTimersByTime(AUTO_REPLY_DELAY_MS);
		});

		// THEN the move sound played once and the step is not solved
		expect(playMoveSound).toHaveBeenCalledTimes(1);
		expect(markLessonCompleted).not.toHaveBeenCalled();
		expect(testSubject.queryByRole("button", { name: FINISH_LESSON_LABEL })).toBeNull();
		testSubject.unmount();
	});
});

describe("LessonPlayer click to move", () => {
	it("selects own pieces, marks destinations and switches or clears the selection", () => {
		// GIVEN a white-to-move step
		renderPlayer(makeLesson());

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

		// THEN nothing is selected and no move is attempted
		expect(boardOptions().squareStyles).toEqual({});
		expect(boardOptions().position).toBe(START_FEN);
		expect(playMoveSound).not.toHaveBeenCalled();
	});

	it("plays the move by clicking the selected piece and then a legal destination", async () => {
		// GIVEN a step with a hint
		const user = userEvent.setup();
		const lesson = makeLesson({ steps: [makeStep({ hints: [HINT_ONE], success: "Moved." })] });
		const testSubject = renderPlayer(lesson);
		await user.click(testSubject.getByRole("button", { name: SHOW_HINT_LABEL }));
		expect(boardOptions().arrows).toContainEqual({
			startSquare: "e2",
			endSquare: "e4",
			color: HINT_ARROW_COLOR
		});

		// WHEN the learner clicks the pawn and then its destination
		playClick("e2", WHITE_PAWN_TYPE);
		playClick("e4");

		// THEN the move plays, the hint arrow clears and the step solves
		expect(playMoveSound).toHaveBeenCalledWith(SOUND_MOVE);
		expect(boardOptions().position).toBe(AFTER_E4_FEN);
		expect(boardOptions().squareStyles).toEqual({});
		expect(boardOptions().arrows).toEqual([]);
		expect(testSubject.getByText("Moved.")).toBeInTheDocument();
		expect(markLessonCompleted).toHaveBeenCalledWith(lesson.id);
	});

	it("captures by clicking a capture destination and styles the quiet and capture markers", () => {
		// GIVEN a capture step
		const lesson = makeLesson({
			steps: [makeStep({ fen: CAPTURE_FEN, line: ["exd5"], success: "Captured." })]
		});
		const testSubject = renderPlayer(lesson);

		// WHEN the learner selects the pawn
		playClick("e4", WHITE_PAWN_TYPE);

		// THEN the quiet destination gets a dot and the capture destination a ring
		expect(boardOptions().squareStyles).toEqual({
			e4: SELECTED_SQUARE_STYLE,
			e5: MOVE_DESTINATION_STYLE,
			d5: CAPTURE_DESTINATION_STYLE
		});

		// WHEN the learner clicks the occupied capture destination
		playClick("d5", BLACK_PAWN_TYPE);

		// THEN the capture plays, markers clear and the step solves
		expect(playMoveSound).toHaveBeenCalledWith(SOUND_CAPTURE);
		expect(boardOptions().position).toBe(AFTER_EXD5_FEN);
		expect(boardOptions().squareStyles).toEqual({});
		expect(testSubject.getByText("Captured.")).toBeInTheDocument();
	});

	it("deduplicates promotion destinations and keeps their capture flag", () => {
		// GIVEN a pawn that can promote quietly or by capturing
		const lesson = makeLesson({
			steps: [makeStep({ fen: CAPTURE_PROMOTION_FEN, line: ["e8=Q+"] })]
		});
		renderPlayer(lesson);

		// WHEN the learner selects the pawn
		playClick("e7", WHITE_PAWN_TYPE);

		// THEN each promotion target appears once with its own marker style
		expect(boardOptions().squareStyles).toEqual({
			e7: SELECTED_SQUARE_STYLE,
			e8: MOVE_DESTINATION_STYLE,
			d8: CAPTURE_DESTINATION_STYLE
		});
	});

	it("marks castling destinations and plays castling by click", () => {
		// GIVEN a castling step
		const lesson = makeLesson({
			steps: [makeStep({ fen: CASTLING_FEN, line: ["O-O"], success: "Castled." })]
		});
		const testSubject = renderPlayer(lesson);

		// WHEN the learner selects the king
		playClick("e1", WHITE_KING_TYPE);

		// THEN both castling destinations are marked as quiet moves
		expect(boardOptions().squareStyles).toMatchObject({
			e1: SELECTED_SQUARE_STYLE,
			g1: MOVE_DESTINATION_STYLE,
			c1: MOVE_DESTINATION_STYLE
		});

		// WHEN the learner clicks the kingside castling square
		playClick("g1");

		// THEN the castle plays and the step solves
		expect(playMoveSound).toHaveBeenCalledWith(SOUND_MOVE);
		expect(boardOptions().position).toBe(AFTER_CASTLE_FEN);
		expect(testSubject.getByText("Castled.")).toBeInTheDocument();
	});

	it("promotes by clicking the promotion destination", () => {
		// GIVEN a promotion step asking for a queen
		const lesson = makeLesson({ steps: [makeStep({ fen: PROMOTION_FEN, line: ["e8=Q"] })] });
		renderPlayer(lesson);

		// WHEN the learner selects the pawn and clicks the last rank
		playClick("e7", WHITE_PAWN_TYPE);
		expect(boardOptions().squareStyles).toEqual({
			e7: SELECTED_SQUARE_STYLE,
			e8: MOVE_DESTINATION_STYLE
		});
		playClick("e8");

		// THEN the queen appears and the move sound plays
		expect(boardOptions().position).toBe(AFTER_PROMOTION_FEN);
		expect(playMoveSound).toHaveBeenCalledWith(SOUND_MOVE);
	});

	it("reports a wrong destination click and clears the selection before retrying", () => {
		// GIVEN a capture step with a wrong-move explanation
		const lesson = makeLesson({
			steps: [
				makeStep({
					fen: CAPTURE_FEN,
					line: ["exd5"],
					wrong: { e5: WRONG_MAP_MESSAGE },
					success: "Captured."
				})
			]
		});
		const testSubject = renderPlayer(lesson);

		// WHEN the learner clicks a legal destination that the lesson rejects
		playClick("e4", WHITE_PAWN_TYPE);
		playClick("e5");

		// THEN feedback and attempts appear, the selection clears and nothing plays
		expect(testSubject.getByText(WRONG_MAP_MESSAGE)).toBeInTheDocument();
		expect(testSubject.getByText("Attempts: 1")).toBeInTheDocument();
		expect(boardOptions().squareStyles).toEqual({});
		expect(boardOptions().position).toBe(CAPTURE_FEN);
		expect(playMoveSound).not.toHaveBeenCalled();

		// WHEN the learner selects again and clicks the correct capture
		playClick("e4", WHITE_PAWN_TYPE);
		playClick("d5", BLACK_PAWN_TYPE);

		// THEN the capture plays and the feedback clears
		expect(playMoveSound).toHaveBeenCalledWith(SOUND_CAPTURE);
		expect(boardOptions().position).toBe(AFTER_EXD5_FEN);
		expect(testSubject.queryByText(WRONG_MAP_MESSAGE)).toBeNull();
		expect(testSubject.queryByText(/Attempts:/)).toBeNull();
	});

	it("clears the selection on Escape, ignores other keys and removes the listener", () => {
		// GIVEN a rendered step with a listener spy
		const removeSpy = vi.spyOn(window, "removeEventListener");
		const testSubject = renderPlayer(makeLesson());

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

		// WHEN a piece is selected and the player unmounts
		playClick("e2", WHITE_PAWN_TYPE);
		removeSpy.mockClear();
		testSubject.unmount();

		// THEN the listener is removed on unmount
		expect(removeSpy).toHaveBeenCalledWith(KEYDOWN_EVENT, expect.any(Function));
	});

	it("ignores clicks on a slide and hides the markers", () => {
		// GIVEN a slide step
		const lesson = makeLesson({ steps: [makeSlideStep({ success: "Slide." })] });
		renderPlayer(lesson);

		// WHEN the learner clicks a piece and a square
		playClick("e2", WHITE_PAWN_TYPE);
		playClick("e4");

		// THEN nothing is selected or played
		expect(boardOptions().squareStyles).toEqual({});
		expect(boardOptions().position).toBe(START_FEN);
		expect(playMoveSound).not.toHaveBeenCalled();
	});

	it("ignores clicks while awaiting the reply and after solving", () => {
		// GIVEN a line waiting on an opponent reply
		vi.useFakeTimers();
		const lesson = makeLesson({
			steps: [makeStep({ fen: ROOKS_FEN, line: ["Rxa8", "Rxa8"], success: "Rooks traded." })]
		});
		renderPlayer(lesson);
		expect(playDrop("a1", "a8")).toBe(true);

		// WHEN the learner clicks while the reply is pending
		playClick("e1", WHITE_KING_TYPE);

		// THEN nothing is selected and markers stay hidden
		expect(boardOptions().squareStyles).toEqual({});

		// WHEN the reply arrives and the step is solved
		act(() => {
			vi.advanceTimersByTime(AUTO_REPLY_DELAY_MS);
		});
		playClick("e1", WHITE_KING_TYPE);

		// THEN clicks are still ignored
		expect(boardOptions().squareStyles).toEqual({});
		expect(boardOptions().position).toBe(AFTER_RX_RXA8_FEN);
		expect(playMoveSound).toHaveBeenCalledTimes(2);
	});

	it("clears a selection when the accepted line has disappeared", () => {
		// GIVEN a step whose accepted line shrinks after rendering
		const lineState: { value: readonly LessonMove[] } = { value: ["e4"] };
		const step: LessonStep = {
			...makeStep(),
			get line() {
				return lineState.value;
			}
		};
		const lesson = makeLesson({ steps: [step] });
		const testSubject = renderPlayer(lesson);
		playClick("e2", WHITE_PAWN_TYPE);
		expect(boardOptions().squareStyles.e2).toEqual(SELECTED_SQUARE_STYLE);

		// WHEN the line empties and the learner clicks the destination
		lineState.value = [];
		playClick("e4");

		// THEN the selection clears without a move, sound or attempt
		expect(boardOptions().squareStyles).toEqual({});
		expect(boardOptions().position).toBe(START_FEN);
		expect(playMoveSound).not.toHaveBeenCalled();
		expect(testSubject.queryByText(/Attempts:/)).toBeNull();
	});
});

describe("LessonPlayer hints and slides", () => {
	it("reveals hints one at a time with a hint arrow and hides the panel once solved", async () => {
		// GIVEN a step with two hints and a legal pending move
		const user = userEvent.setup();
		const lesson = makeLesson({
			steps: [makeStep({ hints: [HINT_ONE, HINT_TWO], success: "Solved." })]
		});
		const testSubject = renderPlayer(lesson);

		// THEN no hint is shown and the board carries no arrow yet
		expect(testSubject.queryByText(HINT_ONE)).toBeNull();
		expect(boardOptions().arrows).toEqual([]);

		// WHEN the learner asks for the first hint
		await user.click(testSubject.getByRole("button", { name: SHOW_HINT_LABEL }));

		// THEN the first hint and the hint arrow appear
		expect(testSubject.getByText(HINT_ONE)).toBeInTheDocument();
		expect(testSubject.getByText("Hint 1")).toBeInTheDocument();
		expect(testSubject.queryByText(HINT_TWO)).toBeNull();
		expect(boardOptions().arrows).toContainEqual({
			startSquare: "e2",
			endSquare: "e4",
			color: HINT_ARROW_COLOR
		});

		// WHEN the learner asks for another hint
		await user.click(testSubject.getByRole("button", { name: SHOW_ANOTHER_HINT_LABEL }));

		// THEN the second hint appears and the hint button disappears
		expect(testSubject.getByText(HINT_TWO)).toBeInTheDocument();
		expect(testSubject.getByText("Hint 2")).toBeInTheDocument();
		expect(testSubject.queryByRole("button", { name: SHOW_ANOTHER_HINT_LABEL })).toBeNull();

		// WHEN the learner then solves the step
		expect(playDrop("e2", "e4")).toBe(true);

		// THEN the success message shows and the hints and hint arrow are gone
		expect(testSubject.getByText("Solved.")).toBeInTheDocument();
		expect(testSubject.queryByText(HINT_ONE)).toBeNull();
		expect(boardOptions().arrows).toEqual([]);
	});

	it("labels a single hint as Hint and hides the button after showing it", async () => {
		// GIVEN a step with one hint
		const user = userEvent.setup();
		const lesson = makeLesson({ steps: [makeStep({ hints: [HINT_ONE] })] });
		const testSubject = renderPlayer(lesson);

		// WHEN the learner asks for the hint
		await user.click(testSubject.getByRole("button", { name: SHOW_HINT_LABEL }));

		// THEN the hint is labelled without a number and the button is gone
		expect(testSubject.getByText("Hint")).toBeInTheDocument();
		expect(testSubject.getByText(HINT_ONE)).toBeInTheDocument();
		expect(testSubject.queryByRole("button", { name: SHOW_HINT_LABEL })).toBeNull();
	});

	it("still shows the hint arrow when the step has no hints", async () => {
		// GIVEN a step without hints
		const user = userEvent.setup();
		const lesson = makeLesson({ steps: [makeStep()] });
		const testSubject = renderPlayer(lesson);

		// WHEN the learner asks for a hint
		await user.click(testSubject.getByRole("button", { name: SHOW_HINT_LABEL }));

		// THEN the hint panel disappears and the arrow stays on the board
		expect(testSubject.queryByRole("button", { name: SHOW_HINT_LABEL })).toBeNull();
		expect(boardOptions().arrows).toContainEqual({
			startSquare: "e2",
			endSquare: "e4",
			color: HINT_ARROW_COLOR
		});
	});

	it("shows hints without an arrow when the pending move is not legal", async () => {
		// GIVEN a step whose pending move cannot be found on the board
		const user = userEvent.setup();
		const lesson = makeLesson({
			steps: [makeStep({ line: ["Zz9"], hints: [HINT_ONE], success: "Impossible." })]
		});
		const testSubject = renderPlayer(lesson);

		// WHEN the learner asks for the hint
		await user.click(testSubject.getByRole("button", { name: SHOW_HINT_LABEL }));

		// THEN the text hint appears without any arrow
		expect(testSubject.getByText(HINT_ONE)).toBeInTheDocument();
		expect(boardOptions().arrows).toEqual([]);
		expect(testSubject.queryByRole("button", { name: SHOW_HINT_LABEL })).toBeNull();
	});

	it("shows a slide with its key point, no board interaction, and finishes the lesson", async () => {
		// GIVEN a single slide step
		const user = userEvent.setup();
		const lesson = makeLesson({
			steps: [makeSlideStep({ success: "Remember this." })]
		});
		const testSubject = renderPlayer(lesson);

		// THEN the slide shows the key point, disables the board and hides the hint panel
		expect(testSubject.getByText("Key point")).toBeInTheDocument();
		expect(testSubject.getByText("Remember this.")).toBeInTheDocument();
		expect(boardOptions().allowDragging).toBe(false);
		expect(testSubject.queryByRole("button", { name: SHOW_HINT_LABEL })).toBeNull();
		expect(playDrop("e2", "e4")).toBe(false);

		// WHEN the learner continues
		await user.click(testSubject.getByRole("button", { name: CONTINUE_LABEL }));

		// THEN the lesson finishes and shows the completion panel
		expect(markLessonCompleted).toHaveBeenCalledWith(lesson.id);
		expect(testSubject.getByRole("heading", { name: LESSON_COMPLETE_HEADING })).toBeInTheDocument();
		expect(testSubject.getByText("Remember this.")).toBeInTheDocument();
	});

	it("advances from a slide to the next step", async () => {
		// GIVEN a slide followed by a move step
		const user = userEvent.setup();
		const lesson = makeLesson({
			steps: [makeSlideStep({ success: "Slide point." }), makeStep({ success: "Move point." })]
		});
		const testSubject = renderPlayer(lesson);

		// WHEN the learner continues
		await user.click(testSubject.getByRole("button", { name: CONTINUE_LABEL }));

		// THEN the first exercise renders as Step 1 of the exercise count
		expect(testSubject.getByText("Step 1 of 1")).toBeInTheDocument();
		expect(testSubject.queryByText("Key point")).toBeNull();
		expect(boardOptions().allowDragging).toBe(true);
	});
});

describe("LessonPlayer exercise numbering", () => {
	it("shows the counter and bar only on exercises, numbered against the exercise count", async () => {
		// GIVEN a lesson with an intro slide, two exercises and slides between and after
		const user = userEvent.setup();
		const lesson = makeLesson({
			steps: [
				makeSlideStep({ success: "Intro." }),
				makeStep({ success: "First exercise." }),
				makeSlideStep({ success: "Middle." }),
				makeStep({ success: "Second exercise." }),
				makeSlideStep({ success: "Outro." })
			]
		});
		const testSubject = renderPlayer(lesson);

		// THEN the intro slide hides the counter and the progress bar
		expect(testSubject.getByText("Intro.")).toBeInTheDocument();
		expect(testSubject.queryByText(STEP_LABEL_PATTERN)).toBeNull();
		expect(stepProgressBar(testSubject.container)).toBeNull();

		// WHEN the learner continues to the first exercise
		await user.click(testSubject.getByRole("button", { name: CONTINUE_LABEL }));

		// THEN it is Step 1 of 2 and the bar is half full
		expect(testSubject.getByText("Step 1 of 2")).toBeInTheDocument();
		expect(stepProgressBar(testSubject.container)?.style.width).toBe(HALF_PROGRESS_WIDTH);

		// WHEN the first exercise is solved and the learner advances to the middle slide
		expect(playDrop("e2", "e4")).toBe(true);
		await user.click(testSubject.getByRole("button", { name: NEXT_STEP_LABEL }));

		// THEN the middle slide hides the counter and the progress bar again
		expect(testSubject.getByText("Middle.")).toBeInTheDocument();
		expect(testSubject.queryByText(STEP_LABEL_PATTERN)).toBeNull();
		expect(stepProgressBar(testSubject.container)).toBeNull();

		// WHEN the learner continues to the final exercise
		await user.click(testSubject.getByRole("button", { name: CONTINUE_LABEL }));

		// THEN it is Step 2 of 2 and the bar is full
		expect(testSubject.getByText("Step 2 of 2")).toBeInTheDocument();
		expect(stepProgressBar(testSubject.container)?.style.width).toBe(FULL_PROGRESS_WIDTH);

		// WHEN the final exercise is solved and the learner advances to the final slide
		expect(playDrop("e2", "e4")).toBe(true);
		await user.click(testSubject.getByRole("button", { name: NEXT_STEP_LABEL }));

		// THEN the final slide hides the counter and bar, and finishing shows completion
		expect(testSubject.getByText("Outro.")).toBeInTheDocument();
		expect(testSubject.queryByText(STEP_LABEL_PATTERN)).toBeNull();
		expect(stepProgressBar(testSubject.container)).toBeNull();
		await user.click(testSubject.getByRole("button", { name: CONTINUE_LABEL }));
		expect(testSubject.getByRole("heading", { name: LESSON_COMPLETE_HEADING })).toBeInTheDocument();
	});
});

describe("LessonPlayer completion panel", () => {
	it("links to the next lesson when the lesson has a successor", async () => {
		// GIVEN a slide lesson whose id is followed by another lesson
		const user = userEvent.setup();
		const lesson = makeLesson({
			id: KING_PIECE_LESSON_ID,
			steps: [makeSlideStep({ success: "King done." })]
		});
		const testSubject = renderPlayer(lesson);

		// WHEN the learner finishes
		await user.click(testSubject.getByRole("button", { name: CONTINUE_LABEL }));

		// THEN the panel links to the next lesson and back to the list
		const panel = completionPanel(testSubject);
		const nextLink = panel.getByRole("link", { name: /Next lesson:/ });
		expect(nextLink).toHaveAttribute("href", `/learn/${NEXT_KING_LESSON_ID}`);
		expect(panel.getByText("King done.")).toBeInTheDocument();
		expect(panel.getByRole("link", { name: BACK_TO_LESSONS_LABEL })).toHaveAttribute(
			"href",
			LESSONS_HREF
		);
	});

	it("omits the next lesson link for the last lesson in the catalog", async () => {
		// GIVEN the last lesson in the catalog
		const user = userEvent.setup();
		const lesson = makeLesson({
			id: LAST_LESSON_ID,
			steps: [makeSlideStep({ success: "Last one." })]
		});
		const testSubject = renderPlayer(lesson);

		// WHEN the learner finishes
		await user.click(testSubject.getByRole("button", { name: CONTINUE_LABEL }));

		// THEN the panel has no next lesson link
		expect(testSubject.getByRole("heading", { name: LESSON_COMPLETE_HEADING })).toBeInTheDocument();
		expect(testSubject.queryByRole("link", { name: /Next lesson:/ })).toBeNull();
	});

	it("falls back to the lesson summary when the final step has no success message", async () => {
		// GIVEN a final slide step without a success message
		const user = userEvent.setup();
		const lesson = makeLesson({
			steps: [makeSlideStep({ success: undefined as unknown as string })]
		});
		const testSubject = renderPlayer(lesson);

		// WHEN the learner finishes
		await user.click(testSubject.getByRole("button", { name: CONTINUE_LABEL }));

		// THEN the lesson summary stands in for the missing message
		expect(completionPanel(testSubject).getByText(FIXTURE_SUMMARY)).toBeInTheDocument();
	});

	it("omits the next lesson link for an unknown lesson id", async () => {
		// GIVEN a lesson id that is not in the catalog
		const user = userEvent.setup();
		const lesson = makeLesson({
			id: UNKNOWN_LESSON_ID,
			steps: [makeSlideStep({ success: "Unknown." })]
		});
		const testSubject = renderPlayer(lesson);

		// WHEN the learner finishes
		await user.click(testSubject.getByRole("button", { name: CONTINUE_LABEL }));

		// THEN the panel has no next lesson link but still links back
		const panel = completionPanel(testSubject);
		expect(panel.queryByRole("link", { name: /Next lesson:/ })).toBeNull();
		expect(panel.getByRole("link", { name: BACK_TO_LESSONS_LABEL })).toHaveAttribute(
			"href",
			LESSONS_HREF
		);
	});
});
