import { act, fireEvent } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vite-plus/test";
import type { Lesson, LessonStep } from "@/lib/learn/types";
import { renderWithProviders } from "@/test/render";
import { LearnListPage } from "./list-page";

const lessonsBox = vi.hoisted(() => ({
	current: [] as Lesson[],
	original: [] as Lesson[]
}));

vi.mock("@/lib/learn/lessons", async (importOriginal) => {
	const actual = await importOriginal<typeof import("@/lib/learn/lessons")>();
	lessonsBox.original = [...actual.LESSONS];
	lessonsBox.current = [...actual.LESSONS];
	return { ...actual, LESSONS: lessonsBox.current };
});

vi.mock("./daily-puzzle", () => ({
	DailyPuzzleSection: () => <section aria-label="Daily puzzle" />
}));

vi.mock("./lesson-preview", () => ({
	LessonPreview: () => null
}));

const START_FEN = "rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1";
const CARD_COUNT = 5;
const BASE_CARD_WIDTH_PX = 300;
const CAROUSEL_GAP_PX = 16;
const TRACK_PADDING_PX = 8;
const TRACK_CLIENT_WIDTH_PX = 500;
const BASE_TARGET_ONE_LEFT_PX = BASE_CARD_WIDTH_PX + CAROUSEL_GAP_PX;
const TRACK_SCROLL_WIDTH_PX =
	TRACK_PADDING_PX * 2 + CARD_COUNT * BASE_CARD_WIDTH_PX + (CARD_COUNT - 1) * CAROUSEL_GAP_PX;
const PROGRAMMATIC_SETTLE_FALLBACK_MS = 800;
const MANUAL_SETTLE_FALLBACK_MS = 200;
const ROLE_REGION = "region";
const ROLE_BUTTON = "button";
const BASICS_TITLE = "Basics";
const STRATEGIES_TITLE = "Strategies";
const DAILY_PUZZLE_NAME = "Daily puzzle";
const NON_PIECE_LESSON_TITLES = [
	"Capturing and piece values",
	"Castling",
	"En passant and promotion",
	"Check, checkmate and stalemate",
	"The back-rank mate"
];
const NON_PIECE_STEP_LABELS = ["4 steps", "2 steps", "2 steps", "2 steps", "2 steps"];
const BASIC_LINK_HREFS = [
	"/learn/capturing",
	"/learn/castling",
	"/learn/en-passant-promotion",
	"/learn/check-checkmate-stalemate",
	"/learn/back-rank-mate"
];
const PIN_LABEL = "3 steps";
const SKEWER_LABEL = "2 steps";

interface MatchMediaOptions {
	reducedMotion?: boolean;
}

function stubMatchMedia({ reducedMotion = false }: MatchMediaOptions = {}) {
	vi.stubGlobal("matchMedia", (query: string) => ({
		matches: query.includes("prefers-reduced-motion") ? reducedMotion : false,
		media: query,
		onchange: null,
		addListener: () => {},
		removeListener: () => {},
		addEventListener: () => {},
		removeEventListener: () => {},
		dispatchEvent: () => false
	}));
}

function stubAnimationFrames() {
	let nextId = 1;
	const pending = new Map<number, FrameRequestCallback>();
	const all = new Map<number, FrameRequestCallback>();
	const request = vi.fn<(callback: FrameRequestCallback) => number>((callback) => {
		const id = nextId;
		nextId += 1;
		pending.set(id, callback);
		all.set(id, callback);
		return id;
	});
	const cancel = vi.fn<(id: number) => void>((id) => {
		pending.delete(id);
	});
	vi.stubGlobal("requestAnimationFrame", request);
	vi.stubGlobal("cancelAnimationFrame", cancel);

	function flushAll() {
		while (pending.size > 0) {
			const entries = [...pending.entries()];
			pending.clear();
			for (const [, callback] of entries) callback(0);
		}
	}

	return { request, cancel, flushAll };
}

function stubWindowTimeouts() {
	let nextId = 1;
	const entries: Array<{ id: number; callback: TimerHandler; delay: number; cleared: boolean }> =
		[];
	vi.spyOn(window, "setTimeout").mockImplementation(((handler: TimerHandler, delay?: number) => {
		const id = nextId;
		nextId += 1;
		entries.push({ id, callback: handler, delay: delay ?? 0, cleared: false });
		return id;
	}) as typeof window.setTimeout);
	vi.spyOn(window, "clearTimeout").mockImplementation(((id?: number) => {
		const entry = entries.find((item) => item.id === id);
		if (entry) entry.cleared = true;
	}) as typeof window.clearTimeout);

	function run(id: number) {
		const entry = entries.find((item) => item.id === id);
		if (!entry || typeof entry.callback !== "function") {
			throw new Error(`unknown timeout ${id}`);
		}
		entry.callback();
	}

	return { entries, run };
}

function stubScrollMetrics(
	element: HTMLElement,
	metrics: { scrollWidth: number; clientWidth: number; scrollLeft: number }
) {
	const state = { ...metrics };
	Object.defineProperty(element, "scrollWidth", {
		configurable: true,
		get: () => state.scrollWidth
	});
	Object.defineProperty(element, "clientWidth", {
		configurable: true,
		get: () => state.clientWidth
	});
	Object.defineProperty(element, "scrollLeft", {
		configurable: true,
		get: () => state.scrollLeft,
		set: (value: number) => {
			state.scrollLeft = value;
		}
	});
	return state;
}

function stubScrollTo(element: HTMLElement) {
	const scrollTo = vi.fn<(options: ScrollToOptions) => void>();
	Object.defineProperty(element, "scrollTo", {
		configurable: true,
		value: scrollTo
	});
	return scrollTo;
}

function requireTrack(container: ParentNode): HTMLUListElement {
	const track = container.querySelector<HTMLUListElement>("ul");
	if (!track) throw new Error("carousel track not found");
	return track;
}

function cardLinks(track: HTMLUListElement): HTMLAnchorElement[] {
	return Array.from(track.querySelectorAll<HTMLAnchorElement>("a"));
}

function emphasizedCardIndex(track: HTMLUListElement): number {
	return Array.from(track.children).findIndex((card) => {
		const surface = card.querySelector('[data-slot="card"]');
		return surface?.classList.contains("border-primary/50") ?? false;
	});
}

function makeStep(overrides: Partial<LessonStep> = {}): LessonStep {
	return {
		fen: START_FEN,
		prompt: "Move the piece.",
		line: ["e4"],
		success: "Well done.",
		...overrides
	};
}

function makeLesson(overrides: Partial<Lesson> = {}): Lesson {
	const id = overrides.id ?? "lesson";
	return {
		id,
		title: `Lesson ${id}`,
		summary: `Summary for ${id}`,
		steps: [makeStep()],
		...overrides
	};
}

function renderListPage() {
	const animation = stubAnimationFrames();
	const testSubject = renderWithProviders(<LearnListPage />);
	return { animation, testSubject };
}

function configureTrack(track: HTMLUListElement) {
	const metrics = stubScrollMetrics(track, {
		scrollWidth: TRACK_SCROLL_WIDTH_PX,
		clientWidth: TRACK_CLIENT_WIDTH_PX,
		scrollLeft: 0
	});
	const scrollTo = stubScrollTo(track);
	return { metrics, scrollTo };
}

function expectFixedSquareCards(track: HTMLUListElement) {
	const cards = Array.from(track.children);
	const firstCardClass = cards[0]?.className;
	for (const card of cards) {
		expect(card).toHaveClass(
			"min-w-0",
			"shrink-0",
			"snap-start",
			"snap-always",
			"size-[300px]",
			"sm:size-[420px]"
		);
		expect(card.className).toBe(firstCardClass);
		const surface = card.querySelector('[data-slot="card"]');
		expect(surface).toHaveClass("transition-[border-color,box-shadow]");
		expect(surface?.className).not.toContain("transition-[width");
	}
}

afterEach(() => {
	vi.unstubAllGlobals();
	vi.restoreAllMocks();
});

beforeEach(() => {
	lessonsBox.current.splice(0, lessonsBox.current.length, ...lessonsBox.original);
	stubMatchMedia();
});

describe("LearnListPage", () => {
	it("renders Basics and Strategies sections with exercise labels, links and the daily puzzle", () => {
		// GIVEN the default lesson catalogue and no IntersectionObserver
		vi.stubGlobal("IntersectionObserver", undefined);
		const { animation, testSubject } = renderListPage();
		act(() => animation.flushAll());

		// WHEN the page renders
		const basicsRegion = testSubject.getByRole(ROLE_REGION, { name: BASICS_TITLE });
		const strategiesRegion = testSubject.getByRole(ROLE_REGION, { name: STRATEGIES_TITLE });

		// THEN the heading, intro, daily puzzle and header links are shown
		expect(testSubject.getByRole("heading", { level: 1 })).toHaveTextContent("Learn the basics");
		expect(testSubject.getByText(/Short interactive lessons/)).toBeInTheDocument();
		expect(testSubject.getByRole(ROLE_REGION, { name: DAILY_PUZZLE_NAME })).toBeInTheDocument();
		expect(testSubject.queryByRole("heading", { name: "More basics" })).toBeNull();
		expect(testSubject.queryByText("More basics")).toBeNull();
		expect(testSubject.getByRole("link", { name: "Meet the pieces" })).toHaveAttribute(
			"href",
			"/learn/pieces"
		);
		expect(testSubject.getByRole("link", { name: "Openings" })).toHaveAttribute(
			"href",
			"/learn/openings"
		);

		// THEN the Basics carousel lists the non-piece lessons with their exercise counts
		const basicsTrack = requireTrack(basicsRegion);
		const basicsLinks = cardLinks(basicsTrack);
		expect(basicsLinks).toHaveLength(CARD_COUNT);
		expect(basicsLinks.map((link) => link.querySelector("h3")?.textContent)).toEqual(
			NON_PIECE_LESSON_TITLES
		);
		expect(basicsLinks.map((link) => link.getAttribute("href"))).toEqual(BASIC_LINK_HREFS);
		for (const [index, label] of NON_PIECE_STEP_LABELS.entries()) {
			expect(basicsLinks[index]).toHaveTextContent(label);
		}
		expect(basicsTrack).toHaveClass("snap-x", "snap-mandatory");
		expectFixedSquareCards(basicsTrack);

		// THEN the Strategies carousel lists every strategy lesson with its exercise counts
		const strategiesTrack = requireTrack(strategiesRegion);
		const expectedStrategyLessons = lessonsBox.original.filter(
			(lesson) => lesson.track === "strategies"
		);
		expect(cardLinks(strategiesTrack)).toHaveLength(expectedStrategyLessons.length);
		const pinLink = strategiesTrack.querySelector<HTMLAnchorElement>(
			'a[href="/learn/strategy-pin"]'
		);
		const skewerLink = strategiesTrack.querySelector<HTMLAnchorElement>(
			'a[href="/learn/strategy-skewer"]'
		);
		expect(pinLink).toHaveTextContent(PIN_LABEL);
		expect(skewerLink).toHaveTextContent(SKEWER_LABEL);
		expect(strategiesTrack).toHaveClass("snap-x", "snap-mandatory");
		expectFixedSquareCards(strategiesTrack);

		// THEN both carousels expose distinct arrow names and start with previous disabled
		expect(testSubject.getByRole(ROLE_BUTTON, { name: "Previous Basics lessons" })).toBeDisabled();
		expect(testSubject.getByRole(ROLE_BUTTON, { name: "Next Basics lessons" })).toBeDisabled();
		expect(
			testSubject.getByRole(ROLE_BUTTON, { name: "Previous Strategies lessons" })
		).toBeDisabled();
		expect(testSubject.getByRole(ROLE_BUTTON, { name: "Next Strategies lessons" })).toBeDisabled();
	});

	it("renders only the Basics carousel when no strategy lessons remain", () => {
		// GIVEN the catalogue contains basics and piece lessons but no strategies
		lessonsBox.current.splice(
			0,
			lessonsBox.current.length,
			...lessonsBox.original.filter((lesson) => lesson.track !== "strategies")
		);
		const { animation, testSubject } = renderListPage();
		act(() => animation.flushAll());

		// WHEN the page renders
		// THEN Basics renders and Strategies is omitted
		expect(testSubject.getByRole(ROLE_REGION, { name: BASICS_TITLE })).toBeInTheDocument();
		expect(testSubject.queryByRole(ROLE_REGION, { name: STRATEGIES_TITLE })).toBeNull();
		expect(testSubject.queryByRole(ROLE_BUTTON, { name: "Next Strategies lessons" })).toBeNull();
		expect(
			cardLinks(requireTrack(testSubject.getByRole(ROLE_REGION, { name: BASICS_TITLE })))
		).toHaveLength(CARD_COUNT);
	});

	it("renders only the Strategies carousel when no basics lessons remain", () => {
		// GIVEN the catalogue contains only strategy lessons
		lessonsBox.current.splice(
			0,
			lessonsBox.current.length,
			...lessonsBox.original.filter((lesson) => lesson.track === "strategies")
		);
		const { animation, testSubject } = renderListPage();
		act(() => animation.flushAll());

		// WHEN the page renders
		// THEN Strategies renders and Basics is omitted
		expect(testSubject.queryByRole(ROLE_REGION, { name: BASICS_TITLE })).toBeNull();
		expect(testSubject.getByRole(ROLE_REGION, { name: STRATEGIES_TITLE })).toBeInTheDocument();
		expect(testSubject.queryByRole(ROLE_BUTTON, { name: "Next Basics lessons" })).toBeNull();
		expect(
			cardLinks(requireTrack(testSubject.getByRole(ROLE_REGION, { name: STRATEGIES_TITLE })))
		).toHaveLength(lessonsBox.current.length);
	});

	it("renders the empty state when no lessons are available and still shows the daily puzzle", () => {
		// GIVEN an empty lesson catalogue
		lessonsBox.current.splice(0, lessonsBox.current.length);

		// WHEN the page renders
		const testSubject = renderWithProviders(<LearnListPage />);

		// THEN the empty state replaces both carousels and the daily puzzle remains
		expect(testSubject.getByText("No lessons yet")).toBeInTheDocument();
		expect(testSubject.getByText("New lessons will show up here.")).toBeInTheDocument();
		expect(testSubject.getByRole(ROLE_REGION, { name: DAILY_PUZZLE_NAME })).toBeInTheDocument();
		expect(testSubject.queryByRole(ROLE_REGION, { name: BASICS_TITLE })).toBeNull();
		expect(testSubject.queryByRole(ROLE_REGION, { name: STRATEGIES_TITLE })).toBeNull();
		expect(testSubject.queryByRole(ROLE_BUTTON, { name: "Next Basics lessons" })).toBeNull();
		expect(testSubject.container.querySelector("ul")).toBeNull();
	});

	it("keeps two independent carousels and settles next and previous programmatic moves", () => {
		// GIVEN a rendered page with measurable tracks
		const { animation, testSubject } = renderListPage();
		const basicsTrack = requireTrack(testSubject.getByRole(ROLE_REGION, { name: BASICS_TITLE }));
		const strategiesTrack = requireTrack(
			testSubject.getByRole(ROLE_REGION, { name: STRATEGIES_TITLE })
		);
		const basics = configureTrack(basicsTrack);
		const strategies = configureTrack(strategiesTrack);
		act(() => animation.flushAll());
		const timeouts = stubWindowTimeouts();

		// THEN both carousels independently enable next and keep previous disabled
		const basicsPrevious = testSubject.getByRole(ROLE_BUTTON, { name: "Previous Basics lessons" });
		const basicsNext = testSubject.getByRole(ROLE_BUTTON, { name: "Next Basics lessons" });
		const strategiesPrevious = testSubject.getByRole(ROLE_BUTTON, {
			name: "Previous Strategies lessons"
		});
		const strategiesNext = testSubject.getByRole(ROLE_BUTTON, { name: "Next Strategies lessons" });
		expect(basicsPrevious).toBeDisabled();
		expect(basicsNext).toBeEnabled();
		expect(strategiesPrevious).toBeDisabled();
		expect(strategiesNext).toBeEnabled();

		// WHEN Next Basics lessons is clicked
		fireEvent.click(basicsNext);

		// THEN only the basics carousel locks snapping and advances
		expect(basicsTrack).toHaveClass("snap-none");
		expect(strategiesTrack).toHaveClass("snap-x", "snap-mandatory");
		expect(emphasizedCardIndex(basicsTrack)).toBe(1);
		expect(emphasizedCardIndex(strategiesTrack)).toBe(0);
		expect(timeouts.entries).toHaveLength(1);
		expect(timeouts.entries[0]?.delay).toBe(PROGRAMMATIC_SETTLE_FALLBACK_MS);
		expect(basics.scrollTo).not.toHaveBeenCalled();
		expect(strategies.scrollTo).not.toHaveBeenCalled();

		// WHEN the basics frame runs and scrollend reaches its target
		act(() => animation.flushAll());
		expect(basics.scrollTo).toHaveBeenCalledWith({
			left: BASE_TARGET_ONE_LEFT_PX,
			behavior: "smooth"
		});
		expect(strategies.scrollTo).not.toHaveBeenCalled();
		basics.metrics.scrollLeft = BASE_TARGET_ONE_LEFT_PX;
		act(() => {
			basicsTrack.dispatchEvent(new Event("scrollend"));
		});

		// THEN basics settles and its fallback is cleared while strategies stays put
		expect(timeouts.entries[0]?.cleared).toBe(true);
		expect(basicsTrack).toHaveClass("snap-x", "snap-mandatory");
		expect(emphasizedCardIndex(basicsTrack)).toBe(1);
		expect(emphasizedCardIndex(strategiesTrack)).toBe(0);
		expect(strategiesTrack).toHaveClass("snap-x", "snap-mandatory");

		// WHEN Next Strategies lessons is clicked and its fallback settles the move
		fireEvent.click(strategiesNext);
		expect(strategiesTrack).toHaveClass("snap-none");
		expect(basicsTrack).toHaveClass("snap-x", "snap-mandatory");
		act(() => animation.flushAll());
		expect(strategies.scrollTo).toHaveBeenCalledWith({
			left: BASE_TARGET_ONE_LEFT_PX,
			behavior: "smooth"
		});
		expect(emphasizedCardIndex(strategiesTrack)).toBe(1);
		expect(emphasizedCardIndex(basicsTrack)).toBe(1);
		expect(timeouts.entries).toHaveLength(2);
		act(() => timeouts.run(timeouts.entries[1]!.id));

		// THEN strategies settles without scrollend and the carousels remain independent
		expect(timeouts.entries[1]?.cleared).toBe(true);
		expect(strategiesTrack).toHaveClass("snap-x", "snap-mandatory");
		expect(emphasizedCardIndex(strategiesTrack)).toBe(1);
		expect(emphasizedCardIndex(basicsTrack)).toBe(1);

		// WHEN Previous Basics lessons is clicked
		fireEvent.click(basicsPrevious);
		expect(basicsTrack).toHaveClass("snap-none");
		expect(emphasizedCardIndex(basicsTrack)).toBe(0);
		act(() => animation.flushAll());
		expect(basics.scrollTo).toHaveBeenLastCalledWith({ left: 0, behavior: "smooth" });
		basics.metrics.scrollLeft = 0;
		act(() => {
			basicsTrack.dispatchEvent(new Event("scrollend"));
		});

		// THEN basics returns to the first card with previous disabled
		expect(emphasizedCardIndex(basicsTrack)).toBe(0);
		expect(basicsPrevious).toBeDisabled();
		expect(emphasizedCardIndex(strategiesTrack)).toBe(1);
	});

	it("uses auto scroll when reduced motion is preferred on the list carousels", () => {
		// GIVEN reduced motion is preferred
		stubMatchMedia({ reducedMotion: true });
		const { animation, testSubject } = renderListPage();
		const basicsTrack = requireTrack(testSubject.getByRole(ROLE_REGION, { name: BASICS_TITLE }));
		const basics = configureTrack(basicsTrack);
		act(() => animation.flushAll());
		const timeouts = stubWindowTimeouts();

		// WHEN Next Basics lessons is clicked and its frame runs
		fireEvent.click(testSubject.getByRole(ROLE_BUTTON, { name: "Next Basics lessons" }));
		act(() => animation.flushAll());

		// THEN the programmatic scroll uses auto behavior
		expect(basics.scrollTo).toHaveBeenCalledWith({
			left: BASE_TARGET_ONE_LEFT_PX,
			behavior: "auto"
		});

		// WHEN scrollend reaches the target
		basics.metrics.scrollLeft = BASE_TARGET_ONE_LEFT_PX;
		act(() => {
			basicsTrack.dispatchEvent(new Event("scrollend"));
		});

		// THEN the fallback is cleared and the second card is active
		expect(timeouts.entries[0]?.cleared).toBe(true);
		expect(emphasizedCardIndex(basicsTrack)).toBe(1);
		expect(testSubject.getByRole(ROLE_BUTTON, { name: "Previous Basics lessons" })).toBeEnabled();
	});

	it("ignores mid-touch scrolls and debounces touch end and cancel on the list carousel", () => {
		// GIVEN a rendered page with measurable Basics track
		const { animation, testSubject } = renderListPage();
		const basicsTrack = requireTrack(testSubject.getByRole(ROLE_REGION, { name: BASICS_TITLE }));
		const basics = configureTrack(basicsTrack);
		act(() => animation.flushAll());
		const timeouts = stubWindowTimeouts();

		// WHEN a touch starts and scroll and scrollend fire during the touch
		fireEvent.touchStart(basicsTrack);
		fireEvent.scroll(basicsTrack);
		act(() => {
			basicsTrack.dispatchEvent(new Event("scrollend"));
		});

		// THEN no settle timer is scheduled
		expect(timeouts.entries).toHaveLength(0);

		// WHEN the touch ends
		fireEvent.touchEnd(basicsTrack);

		// THEN a manual settle timer is scheduled
		expect(timeouts.entries).toHaveLength(1);
		const firstTimer = timeouts.entries[0]!;
		expect(firstTimer.delay).toBe(MANUAL_SETTLE_FALLBACK_MS);

		// WHEN a fresh touch starts and is cancelled
		fireEvent.touchStart(basicsTrack);
		expect(firstTimer.cleared).toBe(true);
		fireEvent.touchCancel(basicsTrack);

		// THEN the cancellation schedules a fresh timer that settles on the aligned first card
		expect(timeouts.entries).toHaveLength(2);
		const secondTimer = timeouts.entries[1]!;
		expect(secondTimer.delay).toBe(MANUAL_SETTLE_FALLBACK_MS);
		act(() => timeouts.run(secondTimer.id));
		expect(basics.scrollTo).not.toHaveBeenCalled();
		expect(emphasizedCardIndex(basicsTrack)).toBe(0);
	});

	it("renders a custom single-card lesson with a singular step label", () => {
		// GIVEN a catalogue with a single exercise lesson
		lessonsBox.current.splice(
			0,
			lessonsBox.current.length,
			makeLesson({
				id: "single-step",
				title: "Single step",
				summary: "A lesson with one step.",
				steps: [makeStep({ line: ["e4"] })]
			})
		);
		const { animation, testSubject } = renderListPage();
		act(() => animation.flushAll());

		// WHEN the page renders
		const track = requireTrack(testSubject.getByRole(ROLE_REGION, { name: BASICS_TITLE }));

		// THEN the card shows the singular step count
		expect(track).toHaveTextContent("1 step");
		expect(track).not.toHaveTextContent("1 steps");
		expect(track).toHaveTextContent("Single step");
		expect(track).toHaveTextContent("A lesson with one step.");
		expect(testSubject.queryByRole(ROLE_REGION, { name: STRATEGIES_TITLE })).toBeNull();
	});
});
