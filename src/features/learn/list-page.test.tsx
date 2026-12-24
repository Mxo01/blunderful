import { act, fireEvent } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vite-plus/test";
import type { Lesson } from "@/lib/learn/types";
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

const BASE_NARROW_WIDTH_PX = 220;
const SM_NARROW_WIDTH_PX = 300;
const CARD_GAP_PX = 16;
const CARD_COUNT = 5;
const TRACK_CLIENT_WIDTH_PX = 500;
const TRACK_SCROLL_WIDTH_PX = 1260;
const SM_TRACK_SCROLL_WIDTH_PX = 1700;
const TRACK_EDGE_SCROLL_PX = 760;
const MEASURED_CARD_HEIGHT_PX = 360;
const TWO_CARD_EXPECTED_SCROLL_PX = 112;
const BASE_TARGET_ONE_LEFT_PX = BASE_NARROW_WIDTH_PX + CARD_GAP_PX;
const BASE_TARGET_TWO_LEFT_PX = 2 * BASE_TARGET_ONE_LEFT_PX;
const SM_TARGET_ONE_LEFT_PX = SM_NARROW_WIDTH_PX + CARD_GAP_PX;
const WIDTH_TRANSITION_MS = 500;
const PROGRAMMATIC_SETTLE_FALLBACK_MS = WIDTH_TRANSITION_MS + 300;
const MANUAL_SETTLE_DEBOUNCE_MS = 140;
const MANUAL_SCROLL_ALIGNED_PX = 2;
const MANUAL_SCROLL_MISALIGNED_PX = 50;
const TIE_SCROLL_PX = BASE_TARGET_ONE_LEFT_PX / 2;
const WIDE_FALLBACK_VIEWPORT_PX = 740;
const NARROW_FALLBACK_VIEWPORT_PX = 500;
const START_FEN = "rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1";
const ONE_STEP_LESSON: Lesson = {
	id: "single-step",
	title: "Single step",
	summary: "A lesson with one step.",
	steps: [
		{
			fen: START_FEN,
			prompt: "Read the rule.",
			line: [],
			success: "Rule read."
		}
	]
};
const NON_PIECE_LESSON_TITLES = [
	"Capturing and piece values",
	"Castling",
	"En passant and promotion",
	"Check, checkmate and stalemate",
	"The back-rank mate"
];
const NON_PIECE_STEP_LABELS = ["6 steps", "4 steps", "4 steps", "5 steps", "4 steps"];

interface MatchMediaOptions {
	reducedMotion?: boolean;
	minWidthMatches?: boolean;
}

function stubMatchMedia({
	reducedMotion = false,
	minWidthMatches = false
}: MatchMediaOptions = {}) {
	vi.stubGlobal("matchMedia", (query: string) => {
		let matches = false;
		if (query.includes("prefers-reduced-motion")) matches = reducedMotion;
		else if (query.includes("min-width")) matches = minWidthMatches;
		return {
			matches,
			media: query,
			onchange: null,
			addListener: () => {},
			removeListener: () => {},
			addEventListener: () => {},
			removeEventListener: () => {},
			dispatchEvent: () => false
		};
	});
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

	function flushNext() {
		const entry = pending.entries().next().value;
		if (!entry) throw new Error("no pending animation frame");
		const [id, callback] = entry;
		pending.delete(id);
		callback(0);
	}

	function flushAll() {
		while (pending.size > 0) {
			const entries = [...pending.entries()];
			pending.clear();
			for (const [, callback] of entries) callback(0);
		}
	}

	function run(id: number) {
		const callback = all.get(id);
		if (!callback) throw new Error(`unknown animation frame ${id}`);
		pending.delete(id);
		callback(0);
	}

	function pendingIds() {
		return [...pending.keys()];
	}

	return { request, cancel, all, flushNext, flushAll, run, pendingIds };
}

function stubWindowTimeouts({ returnNull = false }: { returnNull?: boolean } = {}) {
	let nextId = 1;
	const entries: Array<{ id: number; callback: TimerHandler; delay: number; cleared: boolean }> =
		[];
	const setTimeoutSpy = vi.spyOn(window, "setTimeout").mockImplementation(((
		handler: TimerHandler,
		delay?: number
	) => {
		const id = nextId;
		nextId += 1;
		entries.push({ id, callback: handler, delay: delay ?? 0, cleared: false });
		return (returnNull ? null : id) as number;
	}) as typeof window.setTimeout);
	const clearTimeoutSpy = vi.spyOn(window, "clearTimeout").mockImplementation(((id?: number) => {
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

	return { entries, setTimeoutSpy, clearTimeoutSpy, run };
}

function stubPerformanceNow(initial = 0) {
	let now = initial;
	const spy = vi.spyOn(performance, "now").mockImplementation(() => now);
	return {
		spy,
		advance(ms: number) {
			now += ms;
		}
	};
}

function makeRect(left: number, height = 0): DOMRect {
	return {
		left,
		top: 0,
		right: left,
		bottom: height,
		width: 0,
		height,
		x: left,
		y: 0,
		toJSON: () => ({})
	} as DOMRect;
}

function stubRect(element: Element, left: number, height = 0) {
	Object.defineProperty(element, "getBoundingClientRect", {
		configurable: true,
		value: () => makeRect(left, height)
	});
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

function requireTrack(container: HTMLElement): HTMLUListElement {
	const track = container.querySelector<HTMLUListElement>("ul");
	if (!track) throw new Error("carousel track not found");
	return track;
}

function cardLinks(track: HTMLUListElement): HTMLAnchorElement[] {
	return Array.from(track.querySelectorAll<HTMLAnchorElement>("a"));
}

function emphasizedCardIndex(track: HTMLUListElement): number {
	return Array.from(track.children).findIndex((card) => {
		const summary = card.querySelector("p");
		return summary?.className.includes("line-clamp-3") ?? false;
	});
}

function pointerOver(element: Element, pointerType: string) {
	fireEvent.pointerOver(element, { pointerType });
}

function pointerOut(element: Element, pointerType: string) {
	fireEvent.pointerOut(element, { pointerType });
}

function reactOnClick(element: Element): (() => void) | undefined {
	const key = Object.keys(element).find((name) => name.startsWith("__reactProps$"));
	if (!key) return undefined;
	const props = (element as unknown as Record<string, unknown>)[key];
	if (!props || typeof props !== "object") return undefined;
	const onClick = (props as { onClick?: unknown }).onClick;
	return typeof onClick === "function" ? (onClick as () => void) : undefined;
}

function trimChildrenTo(track: HTMLUListElement, count: number) {
	while (track.children.length > count) {
		const last = track.lastElementChild;
		if (!last) break;
		track.removeChild(last);
	}
}

function mountCarousel({
	scrollLeft = 0,
	scrollWidth = TRACK_SCROLL_WIDTH_PX,
	clientWidth = TRACK_CLIENT_WIDTH_PX
}: { scrollLeft?: number; scrollWidth?: number; clientWidth?: number } = {}) {
	const animation = stubAnimationFrames();
	const testSubject = renderWithProviders(<LearnListPage />);
	const track = requireTrack(testSubject.container);
	const metrics = stubScrollMetrics(track, { scrollWidth, clientWidth, scrollLeft });
	const scrollTo = stubScrollTo(track);
	act(() => animation.flushNext());
	return { animation, testSubject, track, metrics, scrollTo };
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
	it("renders the non-piece lessons with summaries, step counts and the pieces and openings links", () => {
		// GIVEN the default lesson list and no IntersectionObserver
		vi.stubGlobal("IntersectionObserver", undefined);
		const animation = stubAnimationFrames();

		// WHEN the page renders
		const testSubject = renderWithProviders(<LearnListPage />);
		act(() => animation.flushNext());
		const track = requireTrack(testSubject.container);

		// THEN the headings and intro are shown
		expect(testSubject.getByRole("heading", { level: 1 })).toHaveTextContent("Learn the basics");
		expect(testSubject.getByRole("heading", { level: 2 })).toHaveTextContent("More basics");
		expect(testSubject.getByText(/Short interactive lessons/)).toBeInTheDocument();
		expect(testSubject.getByRole("region", { name: "Daily puzzle" })).toBeInTheDocument();

		// THEN the pieces link carries its label without an icon
		const piecesLink = testSubject.getByRole("link", { name: "Meet the pieces" });
		expect(piecesLink).toHaveAttribute("href", "/learn/pieces");
		expect(piecesLink.querySelector("svg")).toBeNull();

		// THEN the openings link carries its label to the openings browser without an icon
		const openingsLink = testSubject.getByRole("link", { name: "Openings" });
		expect(openingsLink).toHaveAttribute("href", "/learn/openings");
		expect(openingsLink.querySelector("svg")).toBeNull();

		// THEN exactly the non-piece lessons are rendered in order
		const links = cardLinks(track);
		expect(links).toHaveLength(CARD_COUNT);
		expect(links.map((link) => link.querySelector("h3")?.textContent)).toEqual(
			NON_PIECE_LESSON_TITLES
		);
		expect(links.map((link) => link.getAttribute("href"))).toEqual([
			"/learn/capturing",
			"/learn/castling",
			"/learn/en-passant-promotion",
			"/learn/check-checkmate-stalemate",
			"/learn/back-rank-mate"
		]);
		expect(Array.from(track.querySelectorAll("li")).map((card) => card.textContent)).toEqual(
			expect.arrayContaining([
				expect.stringContaining("Take enemy pieces"),
				expect.stringContaining("Move your king to safety")
			])
		);
		for (const [index, label] of NON_PIECE_STEP_LABELS.entries()) {
			expect(links[index]).toHaveTextContent(label);
		}

		// THEN the first card is emphasized and the others hide their summary until hovered
		expect(emphasizedCardIndex(track)).toBe(0);
		const summaries = Array.from(track.querySelectorAll("p"));
		expect(summaries[0]?.className).toContain("line-clamp-3");
		for (const summary of summaries.slice(1)) {
			expect(summary.className).toContain("hidden sm:block");
		}

		// THEN the carousel uses native scrolling without snap classes
		expect(track.className).not.toContain("snap-x");
		expect(track.className).not.toContain("snap-none");

		// THEN both arrows start disabled before any measurable scroll range
		expect(testSubject.getByRole("button", { name: "Previous lessons" })).toBeDisabled();
		expect(testSubject.getByRole("button", { name: "Next lessons" })).toBeDisabled();

		// THEN the fallback Reveal wrapper is visible without IntersectionObserver
		const reveal = testSubject.getByRole("heading", { level: 1 }).closest("[data-visible]");
		expect(reveal).toHaveAttribute("data-visible", "true");
	});

	it("renders the empty state when no lessons are available", () => {
		// GIVEN an empty lesson list
		lessonsBox.current.splice(0, lessonsBox.current.length);
		const animation = stubAnimationFrames();

		// WHEN the page renders
		const testSubject = renderWithProviders(<LearnListPage />);
		act(() => animation.flushNext());

		// THEN the empty state is shown instead of the carousel
		expect(testSubject.getByText("No lessons yet")).toBeInTheDocument();
		expect(testSubject.getByText("New lessons will show up here.")).toBeInTheDocument();
		expect(testSubject.queryByRole("button", { name: "Next lessons" })).toBeNull();
		expect(testSubject.container.querySelector("ul")).toBeNull();

		// WHEN the window resizes without a track
		act(() => {
			window.dispatchEvent(new Event("resize"));
		});

		// THEN the handler exits cleanly without scheduling work
		expect(animation.request).toHaveBeenCalledTimes(1);
	});

	it("labels a single-step lesson in the singular", () => {
		// GIVEN a lesson with exactly one step
		lessonsBox.current.splice(0, lessonsBox.current.length, ONE_STEP_LESSON);
		const animation = stubAnimationFrames();

		// WHEN the page renders
		const testSubject = renderWithProviders(<LearnListPage />);
		act(() => animation.flushNext());
		const track = requireTrack(testSubject.container);

		// THEN the card shows the singular step count
		expect(track).toHaveTextContent("1 step");
		expect(track).not.toHaveTextContent("1 steps");
		expect(track).toHaveTextContent("Single step");
		expect(track).toHaveTextContent("A lesson with one step.");
	});

	it("emphasizes hovered and focused cards while ignoring touch pointers", () => {
		// GIVEN a rendered carousel
		const { animation, testSubject, track } = mountCarousel();
		const links = cardLinks(track);

		// WHEN a mouse pointer enters the second card
		pointerOver(links[1]!, "mouse");

		// THEN the second card becomes emphasized
		expect(emphasizedCardIndex(track)).toBe(1);

		// WHEN a touch pointer enters and leaves a card
		pointerOver(links[2]!, "touch");
		pointerOut(links[2]!, "touch");

		// THEN the touch is ignored and the mouse hover remains
		expect(emphasizedCardIndex(track)).toBe(1);

		// WHEN the mouse pointer leaves the second card
		pointerOut(links[1]!, "mouse");

		// THEN the active card regains emphasis
		expect(emphasizedCardIndex(track)).toBe(0);

		// WHEN a mouse pointer leaves a card that is not hovered
		pointerOut(links[4]!, "mouse");

		// THEN the hover state stays empty and emphasis stays on the active card
		expect(emphasizedCardIndex(track)).toBe(0);

		// WHEN a card is hovered and another is focused
		pointerOver(links[3]!, "mouse");
		fireEvent.focus(links[1]!);

		// THEN hover wins over focus
		expect(emphasizedCardIndex(track)).toBe(3);

		// WHEN the focused card loses focus while hover persists
		fireEvent.blur(links[1]!);

		// THEN hover still decides emphasis
		expect(emphasizedCardIndex(track)).toBe(3);

		// WHEN hover leaves
		pointerOut(links[3]!, "mouse");

		// THEN the active card is emphasized again
		expect(emphasizedCardIndex(track)).toBe(0);

		// WHEN a different card is focused and another blurs
		fireEvent.focus(links[1]!);
		fireEvent.focus(links[2]!);
		fireEvent.blur(links[1]!);

		// THEN the focused card keeps emphasis
		expect(emphasizedCardIndex(track)).toBe(2);

		// WHEN the focused card blurs
		fireEvent.blur(links[2]!);

		// THEN emphasis returns to the active card
		expect(emphasizedCardIndex(track)).toBe(0);
		expect(testSubject.getByRole("button", { name: "Previous lessons" })).toBeDisabled();
		expect(animation.request).toHaveBeenCalled();
	});

	it("resets the track to the first card on mount and enables next when scrollable", () => {
		// GIVEN a track that starts scrolled away from the first card
		const animation = stubAnimationFrames();
		const testSubject = renderWithProviders(<LearnListPage />);
		const track = requireTrack(testSubject.container);
		const metrics = stubScrollMetrics(track, {
			scrollWidth: TRACK_SCROLL_WIDTH_PX,
			clientWidth: TRACK_CLIENT_WIDTH_PX,
			scrollLeft: TRACK_SCROLL_WIDTH_PX
		});

		// WHEN the mount frame runs
		act(() => animation.flushNext());

		// THEN the track resets to zero and the first card is active
		expect(metrics.scrollLeft).toBe(0);
		expect(emphasizedCardIndex(track)).toBe(0);
		expect(testSubject.getByRole("button", { name: "Previous lessons" })).toBeDisabled();
		expect(testSubject.getByRole("button", { name: "Next lessons" })).toBeEnabled();
	});

	it("debounces manual scrolls and moves the nearest card into alignment", () => {
		// GIVEN a measurable carousel with fixed timers and clock
		const timeouts = stubWindowTimeouts();
		stubPerformanceNow();
		const { animation, testSubject, track, metrics, scrollTo } = mountCarousel();
		const previous = testSubject.getByRole("button", { name: "Previous lessons" });
		const next = testSubject.getByRole("button", { name: "Next lessons" });

		// WHEN a manual scroll lands near the third card
		metrics.scrollLeft = BASE_TARGET_TWO_LEFT_PX - MANUAL_SCROLL_ALIGNED_PX;
		fireEvent.scroll(track);

		// THEN a debounce timer is scheduled without moving yet
		expect(timeouts.entries).toHaveLength(1);
		const firstManualTimer = timeouts.entries[0]!;
		expect(firstManualTimer.delay).toBe(MANUAL_SETTLE_DEBOUNCE_MS);
		expect(scrollTo).not.toHaveBeenCalled();

		// WHEN another scroll fires before the debounce expires
		fireEvent.scroll(track);

		// THEN the first timer is cleared and a fresh one is scheduled
		expect(firstManualTimer.cleared).toBe(true);
		expect(timeouts.entries).toHaveLength(2);
		const secondManualTimer = timeouts.entries[1]!;
		expect(secondManualTimer.delay).toBe(MANUAL_SETTLE_DEBOUNCE_MS);

		// WHEN the debounce timer fires
		act(() => timeouts.run(secondManualTimer.id));

		// THEN the nearest card becomes active and a programmatic move starts
		expect(emphasizedCardIndex(track)).toBe(2);
		expect(previous).toBeEnabled();
		expect(next).toBeEnabled();
		expect(timeouts.entries).toHaveLength(3);
		const fallback = timeouts.entries[2]!;
		expect(fallback.delay).toBe(PROGRAMMATIC_SETTLE_FALLBACK_MS);

		// WHEN the programmatic frame runs
		act(() => animation.flushAll());

		// THEN the track scrolls smoothly to the aligned offset
		expect(scrollTo).toHaveBeenCalledTimes(1);
		expect(scrollTo).toHaveBeenCalledWith({
			left: BASE_TARGET_TWO_LEFT_PX,
			behavior: "smooth"
		});

		// WHEN scrollend fires at the target before the transition finishes
		metrics.scrollLeft = BASE_TARGET_TWO_LEFT_PX;
		act(() => {
			track.dispatchEvent(new Event("scrollend"));
		});

		// THEN the fallback is replaced by a shortened settle timer
		expect(fallback.cleared).toBe(true);
		expect(timeouts.entries).toHaveLength(4);
		const settleTimer = timeouts.entries[3]!;
		expect(settleTimer.delay).toBe(WIDTH_TRANSITION_MS);

		// WHEN the settle timer fires
		act(() => timeouts.run(settleTimer.id));

		// THEN the move completes and hover is accepted again
		expect(emphasizedCardIndex(track)).toBe(2);
		expect(previous).toBeEnabled();
		expect(next).toBeEnabled();
		pointerOver(cardLinks(track)[1]!, "mouse");
		expect(emphasizedCardIndex(track)).toBe(1);
	});

	it("settles an aligned manual scroll from scrollend and clears its pending timer", () => {
		// GIVEN an aligned carousel with a pending manual debounce timer
		const timeouts = stubWindowTimeouts();
		const { track, testSubject, scrollTo } = mountCarousel();
		fireEvent.scroll(track);
		const manualTimer = timeouts.entries[0]!;

		// WHEN scrollend fires before the debounce timer
		act(() => {
			track.dispatchEvent(new Event("scrollend"));
		});

		// THEN the pending timer is cleared and no programmatic move starts
		expect(manualTimer.cleared).toBe(true);
		expect(timeouts.entries).toHaveLength(1);
		expect(scrollTo).not.toHaveBeenCalled();
		expect(emphasizedCardIndex(track)).toBe(0);
		expect(testSubject.getByRole("button", { name: "Previous lessons" })).toBeDisabled();
		expect(testSubject.getByRole("button", { name: "Next lessons" })).toBeEnabled();
	});

	it("settles an aligned manual scroll from the debounce timer", () => {
		// GIVEN an active card scrolled within the settle tolerance
		const timeouts = stubWindowTimeouts();
		const { track, scrollTo, metrics } = mountCarousel();
		metrics.scrollLeft = MANUAL_SCROLL_ALIGNED_PX;
		fireEvent.scroll(track);
		const manualTimer = timeouts.entries[0]!;

		// WHEN the debounce timer fires
		act(() => timeouts.run(manualTimer.id));

		// THEN the active card stays put without a programmatic move
		expect(scrollTo).not.toHaveBeenCalled();
		expect(timeouts.entries).toHaveLength(1);
		expect(emphasizedCardIndex(track)).toBe(0);
	});

	it("re-aligns a misaligned active card and resolves equidistant ties to the lower card", () => {
		// GIVEN the track sits halfway between the first and second card
		const timeouts = stubWindowTimeouts();
		stubPerformanceNow();
		const { animation, track, metrics, scrollTo } = mountCarousel();
		metrics.scrollLeft = TIE_SCROLL_PX;
		fireEvent.scroll(track);
		const manualTimer = timeouts.entries[0]!;

		// WHEN the debounce timer fires
		act(() => timeouts.run(manualTimer.id));

		// THEN the lower card is chosen and a programmatic realignment starts
		expect(timeouts.entries).toHaveLength(2);
		expect(timeouts.entries[1]?.delay).toBe(PROGRAMMATIC_SETTLE_FALLBACK_MS);
		act(() => animation.flushAll());
		expect(scrollTo).toHaveBeenCalledTimes(1);
		expect(scrollTo).toHaveBeenCalledWith({ left: 0, behavior: "smooth" });
		expect(emphasizedCardIndex(track)).toBe(0);
	});

	it("clears a pending manual settle timer when an arrow starts a programmatic move", () => {
		// GIVEN a pending manual debounce timer
		const timeouts = stubWindowTimeouts();
		stubPerformanceNow();
		const { animation, testSubject, track, scrollTo } = mountCarousel();
		fireEvent.scroll(track);
		const manualTimer = timeouts.entries[0]!;

		// WHEN the next arrow is clicked
		fireEvent.click(testSubject.getByRole("button", { name: "Next lessons" }));

		// THEN the manual timer is cleared and the arrow move begins
		expect(manualTimer.cleared).toBe(true);
		expect(timeouts.entries).toHaveLength(2);
		expect(timeouts.entries[1]?.delay).toBe(PROGRAMMATIC_SETTLE_FALLBACK_MS);
		expect(emphasizedCardIndex(track)).toBe(1);
		act(() => animation.flushAll());
		expect(scrollTo).toHaveBeenCalledWith({
			left: BASE_TARGET_ONE_LEFT_PX,
			behavior: "smooth"
		});
	});

	it("locks scrolling and hover until the programmatic move settles", () => {
		// GIVEN a fixed clock and a rendered carousel
		const timeouts = stubWindowTimeouts();
		const clock = stubPerformanceNow();
		const { animation, testSubject, track, metrics, scrollTo } = mountCarousel();
		const links = cardLinks(track);
		const next = testSubject.getByRole("button", { name: "Next lessons" });

		// WHEN the next arrow is clicked
		fireEvent.click(next);

		// THEN the target card is emphasized and a fallback timer is scheduled
		expect(emphasizedCardIndex(track)).toBe(1);
		expect(timeouts.entries).toHaveLength(1);
		const fallback = timeouts.entries[0]!;
		expect(fallback.delay).toBe(PROGRAMMATIC_SETTLE_FALLBACK_MS);

		// WHEN scroll, hover, focus and touch-end events arrive while locked
		fireEvent.scroll(track);
		pointerOver(links[3]!, "mouse");
		fireEvent.focus(links[2]!);
		fireEvent.touchEnd(track);

		// THEN they are ignored and no manual timer is queued
		expect(timeouts.entries).toHaveLength(1);
		expect(emphasizedCardIndex(track)).toBe(1);

		// WHEN scrollend fires before the programmatic target offset is known
		act(() => {
			track.dispatchEvent(new Event("scrollend"));
		});

		// THEN the fallback stays pending
		expect(fallback.cleared).toBe(false);
		expect(timeouts.entries).toHaveLength(1);

		// WHEN the programmatic frame runs
		act(() => animation.flushAll());

		// THEN the track scrolls smoothly to the next card
		expect(scrollTo).toHaveBeenCalledTimes(1);
		expect(scrollTo).toHaveBeenCalledWith({
			left: BASE_TARGET_ONE_LEFT_PX,
			behavior: "smooth"
		});

		// WHEN scrollend fires while the track is still short of the target
		metrics.scrollLeft = 0;
		act(() => {
			track.dispatchEvent(new Event("scrollend"));
		});

		// THEN settlement is ignored and the fallback is untouched
		expect(fallback.cleared).toBe(false);
		expect(timeouts.entries).toHaveLength(1);

		// WHEN the track reaches the target and scrollend fires partway through
		clock.advance(100);
		metrics.scrollLeft = BASE_TARGET_ONE_LEFT_PX;
		act(() => {
			track.dispatchEvent(new Event("scrollend"));
		});

		// THEN the fallback is replaced by a settle timer for the remaining time
		expect(fallback.cleared).toBe(true);
		expect(timeouts.entries).toHaveLength(2);
		const settleTimer = timeouts.entries[1]!;
		expect(settleTimer.delay).toBe(WIDTH_TRANSITION_MS - 100);

		// WHEN the settle timer fires
		act(() => timeouts.run(settleTimer.id));

		// THEN the move completes and hover works again
		expect(emphasizedCardIndex(track)).toBe(1);
		pointerOver(links[2]!, "mouse");
		expect(emphasizedCardIndex(track)).toBe(2);
	});

	it("advances two cards on a rapid double click and ignores stale frames and timers", () => {
		// GIVEN a rendered carousel with a working next arrow
		const timeouts = stubWindowTimeouts();
		stubPerformanceNow();
		const { animation, testSubject, track, scrollTo } = mountCarousel();
		const next = testSubject.getByRole("button", { name: "Next lessons" });

		// WHEN the next arrow is clicked twice before the first frame runs
		fireEvent.click(next);
		const firstFrameId = animation.pendingIds()[0];
		if (firstFrameId === undefined) throw new Error("expected first programmatic frame");
		const firstTimer = timeouts.entries[0]!;
		fireEvent.click(next);

		// THEN the first frame is cancelled and the first timer is cleared
		expect(animation.cancel).toHaveBeenCalledWith(firstFrameId);
		expect(firstTimer.cleared).toBe(true);
		expect(timeouts.entries).toHaveLength(2);
		const secondTimer = timeouts.entries[1]!;
		expect(emphasizedCardIndex(track)).toBe(2);

		// WHEN the stale frame and stale timer callbacks run anyway
		act(() => {
			animation.run(firstFrameId);
			timeouts.run(firstTimer.id);
		});

		// THEN they do nothing and the carousel stays locked
		expect(scrollTo).not.toHaveBeenCalled();
		expect(secondTimer.cleared).toBe(false);
		pointerOver(cardLinks(track)[3]!, "mouse");
		expect(emphasizedCardIndex(track)).toBe(2);

		// WHEN the second frame runs
		act(() => animation.flushAll());

		// THEN it scrolls to the second target
		expect(scrollTo).toHaveBeenCalledTimes(1);
		expect(scrollTo).toHaveBeenCalledWith({
			left: BASE_TARGET_TWO_LEFT_PX,
			behavior: "smooth"
		});

		// WHEN the second fallback timer fires
		act(() => timeouts.run(secondTimer.id));

		// THEN the second card remains active and hover works again
		expect(emphasizedCardIndex(track)).toBe(2);
		pointerOver(cardLinks(track)[1]!, "mouse");
		expect(emphasizedCardIndex(track)).toBe(1);
	});

	it("navigates back with the previous arrow and realigns the active card on resize", () => {
		// GIVEN a fixed clock and a rendered carousel
		const timeouts = stubWindowTimeouts();
		const clock = stubPerformanceNow();
		const { animation, testSubject, track, metrics, scrollTo } = mountCarousel();
		const previous = testSubject.getByRole("button", { name: "Previous lessons" });
		const next = testSubject.getByRole("button", { name: "Next lessons" });

		// WHEN the next arrow moves to the second card and settles
		fireEvent.click(next);
		act(() => animation.flushAll());
		metrics.scrollLeft = BASE_TARGET_ONE_LEFT_PX;
		clock.advance(WIDTH_TRANSITION_MS);
		act(() => {
			track.dispatchEvent(new Event("scrollend"));
		});
		expect(emphasizedCardIndex(track)).toBe(1);
		expect(previous).toBeEnabled();

		// WHEN the next arrow moves again to the third card and settles
		fireEvent.click(next);
		act(() => animation.flushAll());
		metrics.scrollLeft = BASE_TARGET_TWO_LEFT_PX;
		clock.advance(WIDTH_TRANSITION_MS);
		act(() => {
			track.dispatchEvent(new Event("scrollend"));
		});
		expect(emphasizedCardIndex(track)).toBe(2);
		expect(scrollTo).toHaveBeenLastCalledWith({
			left: BASE_TARGET_TWO_LEFT_PX,
			behavior: "smooth"
		});

		// WHEN the window resizes after the track drifted away
		metrics.scrollLeft = MANUAL_SCROLL_MISALIGNED_PX;
		act(() => {
			window.dispatchEvent(new Event("resize"));
		});

		// THEN the active card is realigned and the arrow states refresh
		expect(metrics.scrollLeft).toBe(BASE_TARGET_TWO_LEFT_PX);
		expect(emphasizedCardIndex(track)).toBe(2);
		expect(previous).toBeEnabled();
		expect(next).toBeEnabled();

		// WHEN the previous arrow moves back to the second card and settles
		fireEvent.click(previous);
		act(() => animation.flushAll());
		expect(scrollTo).toHaveBeenLastCalledWith({
			left: BASE_TARGET_ONE_LEFT_PX,
			behavior: "smooth"
		});
		metrics.scrollLeft = BASE_TARGET_ONE_LEFT_PX;
		clock.advance(WIDTH_TRANSITION_MS);
		act(() => {
			track.dispatchEvent(new Event("scrollend"));
		});

		// WHEN the previous arrow moves back to the first card and settles
		fireEvent.click(previous);
		act(() => animation.flushAll());
		expect(scrollTo).toHaveBeenLastCalledWith({ left: 0, behavior: "smooth" });
		metrics.scrollLeft = 0;
		clock.advance(WIDTH_TRANSITION_MS);
		act(() => {
			track.dispatchEvent(new Event("scrollend"));
		});

		// THEN the first card is active and previous is disabled
		expect(emphasizedCardIndex(track)).toBe(0);
		expect(previous).toBeDisabled();
		expect(next).toBeEnabled();
		expect(timeouts.entries.length).toBeGreaterThan(0);
	});

	it("settles immediately on scrollend when reduced motion is preferred", () => {
		// GIVEN reduced motion and a fixed clock
		stubMatchMedia({ reducedMotion: true });
		const timeouts = stubWindowTimeouts();
		stubPerformanceNow();
		const { animation, testSubject, track, metrics, scrollTo } = mountCarousel();

		// WHEN the next arrow is clicked and its frame runs
		fireEvent.click(testSubject.getByRole("button", { name: "Next lessons" }));
		act(() => animation.flushAll());

		// THEN the programmatic scroll uses auto behavior
		expect(scrollTo).toHaveBeenCalledWith({
			left: BASE_TARGET_ONE_LEFT_PX,
			behavior: "auto"
		});

		// WHEN the track reaches the target and scrollend fires at once
		metrics.scrollLeft = BASE_TARGET_ONE_LEFT_PX;
		act(() => {
			track.dispatchEvent(new Event("scrollend"));
		});

		// THEN the fallback timer is cleared and the carousel settles immediately
		expect(timeouts.entries).toHaveLength(1);
		expect(timeouts.entries[0]?.cleared).toBe(true);
		expect(emphasizedCardIndex(track)).toBe(1);
		expect(testSubject.getByRole("button", { name: "Previous lessons" })).toBeEnabled();
	});

	it("falls back to small-screen widths and smooth scroll without matchMedia on a wide viewport", () => {
		// GIVEN matchMedia is unavailable and the window is wide
		vi.stubGlobal("matchMedia", undefined);
		vi.spyOn(window, "innerWidth", "get").mockReturnValue(WIDE_FALLBACK_VIEWPORT_PX);
		stubPerformanceNow();
		const { animation, testSubject, scrollTo } = mountCarousel({
			scrollWidth: SM_TRACK_SCROLL_WIDTH_PX
		});

		// WHEN the next arrow is clicked
		fireEvent.click(testSubject.getByRole("button", { name: "Next lessons" }));
		act(() => animation.flushAll());

		// THEN the small-screen widths and smooth scroll are used
		expect(scrollTo).toHaveBeenCalledWith({
			left: SM_TARGET_ONE_LEFT_PX,
			behavior: "smooth"
		});
	});

	it("falls back to base widths without matchMedia on a narrow viewport", () => {
		// GIVEN matchMedia is unavailable and the window is narrow
		vi.stubGlobal("matchMedia", undefined);
		vi.spyOn(window, "innerWidth", "get").mockReturnValue(NARROW_FALLBACK_VIEWPORT_PX);
		stubPerformanceNow();
		const { animation, testSubject, scrollTo } = mountCarousel();

		// WHEN the next arrow is clicked
		fireEvent.click(testSubject.getByRole("button", { name: "Next lessons" }));
		act(() => animation.flushAll());

		// THEN the base widths and smooth scroll are used
		expect(scrollTo).toHaveBeenCalledWith({
			left: BASE_TARGET_ONE_LEFT_PX,
			behavior: "smooth"
		});
	});

	it("uses small-screen widths when matchMedia reports a wide viewport", () => {
		// GIVEN the small-screen breakpoint matches and smooth scrolling is default
		stubMatchMedia({ minWidthMatches: true });
		stubPerformanceNow();
		const { animation, testSubject, scrollTo } = mountCarousel({
			scrollWidth: SM_TRACK_SCROLL_WIDTH_PX
		});

		// WHEN the next arrow is clicked
		fireEvent.click(testSubject.getByRole("button", { name: "Next lessons" }));
		act(() => animation.flushAll());

		// THEN the small-screen widths are used
		expect(scrollTo).toHaveBeenCalledWith({
			left: SM_TARGET_ONE_LEFT_PX,
			behavior: "smooth"
		});
	});

	it("measures the first card height as the emphasized width and clamps the scroll", () => {
		// GIVEN two remaining cards and a measured first card height
		stubPerformanceNow();
		const animation = stubAnimationFrames();
		const testSubject = renderWithProviders(<LearnListPage />);
		const track = requireTrack(testSubject.container);
		stubScrollMetrics(track, {
			scrollWidth: TRACK_SCROLL_WIDTH_PX,
			clientWidth: TRACK_CLIENT_WIDTH_PX,
			scrollLeft: 0
		});
		const cards = Array.from(track.children);
		stubRect(cards[0]!, 0, MEASURED_CARD_HEIGHT_PX);
		const scrollTo = stubScrollTo(track);
		act(() => animation.flushNext());
		trimChildrenTo(track, 2);

		// WHEN the next arrow is clicked
		fireEvent.click(testSubject.getByRole("button", { name: "Next lessons" }));
		act(() => animation.flushAll());

		// THEN the scroll is clamped using the measured emphasized width
		expect(scrollTo).toHaveBeenCalledWith({
			left: TWO_CARD_EXPECTED_SCROLL_PX,
			behavior: "smooth"
		});
	});

	it("falls back to constant widths when the first child is not an HTML element", () => {
		// GIVEN the track reports no element first child
		stubPerformanceNow();
		const animation = stubAnimationFrames();
		const testSubject = renderWithProviders(<LearnListPage />);
		const track = requireTrack(testSubject.container);
		stubScrollMetrics(track, {
			scrollWidth: TRACK_SCROLL_WIDTH_PX,
			clientWidth: TRACK_CLIENT_WIDTH_PX,
			scrollLeft: 0
		});
		Object.defineProperty(track, "firstElementChild", {
			configurable: true,
			value: null
		});
		const scrollTo = stubScrollTo(track);
		act(() => animation.flushNext());

		// WHEN the next arrow is clicked
		fireEvent.click(testSubject.getByRole("button", { name: "Next lessons" }));
		act(() => animation.flushAll());

		// THEN the base widths are used
		expect(scrollTo).toHaveBeenCalledWith({
			left: BASE_TARGET_ONE_LEFT_PX,
			behavior: "smooth"
		});
	});

	it("scrolls to zero when the track loses its cards before the frame", () => {
		// GIVEN a carousel whose cards disappear after the click
		const timeouts = stubWindowTimeouts();
		stubPerformanceNow();
		const { animation, testSubject, track, scrollTo } = mountCarousel();

		// WHEN the next arrow is clicked and the cards are removed before the frame
		fireEvent.click(testSubject.getByRole("button", { name: "Next lessons" }));
		track.replaceChildren();
		act(() => animation.flushAll());

		// THEN the frame scrolls to zero
		expect(scrollTo).toHaveBeenCalledWith({ left: 0, behavior: "smooth" });

		// WHEN the page unmounts with the fallback pending
		testSubject.unmount();
		expect(timeouts.entries[0]?.cleared).toBe(true);
	});

	it("ignores arrow clicks when the target would not change or the track has no cards", () => {
		// GIVEN a carousel where only one card remains
		const timeouts = stubWindowTimeouts();
		const { testSubject, track, scrollTo } = mountCarousel();
		trimChildrenTo(track, 1);

		// WHEN the next arrow is clicked
		fireEvent.click(testSubject.getByRole("button", { name: "Next lessons" }));

		// THEN nothing scrolls or schedules a fallback
		expect(scrollTo).not.toHaveBeenCalled();
		expect(timeouts.entries).toHaveLength(0);

		// WHEN every card is removed and the next arrow is clicked
		track.replaceChildren();
		fireEvent.click(testSubject.getByRole("button", { name: "Next lessons" }));

		// THEN the click still exits cleanly
		expect(scrollTo).not.toHaveBeenCalled();
		expect(timeouts.entries).toHaveLength(0);
	});

	it("cancels pending manual work on unmount and ignores late timers", () => {
		// GIVEN a pending manual debounce timer
		const timeouts = stubWindowTimeouts();
		const { testSubject, track, scrollTo } = mountCarousel();
		fireEvent.scroll(track);
		const manualTimer = timeouts.entries[0]!;

		// WHEN the page unmounts before the timer fires
		testSubject.unmount();

		// THEN the timer is cleared
		expect(manualTimer.cleared).toBe(true);

		// WHEN the stale timer callback runs anyway
		act(() => timeouts.run(manualTimer.id));

		// THEN it finds no track and performs no scroll
		expect(scrollTo).not.toHaveBeenCalled();
	});

	it("cancels a pending programmatic frame, fallback and resize listener on unmount", () => {
		// GIVEN a pending programmatic frame and fallback timer
		const timeouts = stubWindowTimeouts();
		stubPerformanceNow();
		const { animation, testSubject, track, metrics, scrollTo } = mountCarousel();
		fireEvent.click(testSubject.getByRole("button", { name: "Next lessons" }));
		const frameId = animation.pendingIds()[0];
		if (frameId === undefined) throw new Error("expected programmatic frame");
		const fallback = timeouts.entries[0]!;

		// WHEN the page unmounts before the frame and timer fire
		testSubject.unmount();

		// THEN the frame is cancelled and the fallback cleared
		expect(animation.cancel).toHaveBeenCalledWith(frameId);
		expect(fallback.cleared).toBe(true);

		// WHEN the stale frame, stale timer and resize events fire after unmount
		act(() => {
			animation.run(frameId);
			timeouts.run(fallback.id);
		});
		metrics.scrollLeft = MANUAL_SCROLL_MISALIGNED_PX;
		act(() => {
			window.dispatchEvent(new Event("resize"));
		});

		// THEN nothing scrolls and the resize listener is gone
		expect(scrollTo).not.toHaveBeenCalled();
		expect(metrics.scrollLeft).toBe(MANUAL_SCROLL_MISALIGNED_PX);
		expect(track.isConnected).toBe(false);
	});

	it("removes a settled manual scroll timer when the cards disappear first", () => {
		// GIVEN a pending manual debounce timer
		const timeouts = stubWindowTimeouts();
		const { track, scrollTo } = mountCarousel();
		fireEvent.scroll(track);
		const manualTimer = timeouts.entries[0]!;

		// WHEN every card is removed before the debounce fires
		track.replaceChildren();
		act(() => timeouts.run(manualTimer.id));

		// THEN the settle exits without scheduling a move
		expect(scrollTo).not.toHaveBeenCalled();
		expect(timeouts.entries).toHaveLength(1);
	});

	it("tracks touch state, cancels pending debounce and ignores touch scrolls", () => {
		// GIVEN a rendered carousel
		const timeouts = stubWindowTimeouts();
		const { track } = mountCarousel();

		// WHEN a touch starts with no pending timer
		fireEvent.touchStart(track);

		// THEN scroll and scrollend during touch are ignored
		fireEvent.scroll(track);
		act(() => {
			track.dispatchEvent(new Event("scrollend"));
		});
		expect(timeouts.entries).toHaveLength(0);

		// WHEN the touch ends
		fireEvent.touchEnd(track);

		// THEN a manual settle timer is scheduled
		expect(timeouts.entries).toHaveLength(1);
		const firstTimer = timeouts.entries[0]!;
		expect(firstTimer.delay).toBe(MANUAL_SETTLE_DEBOUNCE_MS);

		// WHEN a scroll event fires before that timer
		fireEvent.scroll(track);

		// THEN the first timer is replaced by a fresh one
		expect(firstTimer.cleared).toBe(true);
		expect(timeouts.entries).toHaveLength(2);
		const secondTimer = timeouts.entries[1]!;

		// WHEN a new touch starts and is cancelled
		fireEvent.touchStart(track);
		expect(secondTimer.cleared).toBe(true);
		fireEvent.touchCancel(track);

		// THEN a fresh debounce timer is scheduled again
		expect(timeouts.entries).toHaveLength(3);
		expect(timeouts.entries[2]?.delay).toBe(MANUAL_SETTLE_DEBOUNCE_MS);
	});

	it("handles a programmatic request after the track disappears", () => {
		// GIVEN a rendered page and its next arrow handler
		const animation = stubAnimationFrames();
		const testSubject = renderWithProviders(<LearnListPage />);
		const next = testSubject.getByRole("button", { name: "Next lessons" });
		const onClick = reactOnClick(next);
		if (!onClick) throw new Error("next lessons has no click handler");

		// WHEN the handler requests a scroll and the lesson list empties in the same update
		act(() => {
			onClick();
			lessonsBox.current.splice(0, lessonsBox.current.length);
		});

		// THEN the empty state renders and the queued request exits without a track
		expect(testSubject.getByText("No lessons yet")).toBeInTheDocument();
		act(() => animation.flushAll());

		// WHEN the stale handler runs again with no track
		onClick();
		expect(testSubject.getByText("No lessons yet")).toBeInTheDocument();
		testSubject.unmount();
	});

	it("settles cleanly when timer handles are unavailable", () => {
		// GIVEN timers return no handle and the clock is fixed
		const timeouts = stubWindowTimeouts({ returnNull: true });
		const clock = stubPerformanceNow();
		const { animation, testSubject, track, metrics, scrollTo } = mountCarousel();

		// WHEN the next arrow is clicked and its frame runs
		fireEvent.click(testSubject.getByRole("button", { name: "Next lessons" }));
		act(() => animation.flushAll());
		expect(scrollTo).toHaveBeenCalledTimes(1);

		// WHEN scrollend reaches the target while the clock has not elapsed
		metrics.scrollLeft = BASE_TARGET_ONE_LEFT_PX;
		act(() => {
			track.dispatchEvent(new Event("scrollend"));
		});

		// THEN a settle timeout without a stored handle is attempted
		expect(timeouts.entries).toHaveLength(2);

		// WHEN time has passed and scrollend fires again
		clock.advance(WIDTH_TRANSITION_MS + 100);
		act(() => {
			track.dispatchEvent(new Event("scrollend"));
		});

		// THEN the move finalizes and the target card is active
		expect(emphasizedCardIndex(track)).toBe(1);
		expect(testSubject.getByRole("button", { name: "Previous lessons" })).toBeEnabled();
	});

	it("uses base widths and smooth scroll when window is unavailable in the frame", () => {
		// GIVEN a pending programmatic frame
		stubPerformanceNow();
		const { animation, testSubject, scrollTo } = mountCarousel();
		fireEvent.click(testSubject.getByRole("button", { name: "Next lessons" }));
		const frameId = animation.pendingIds()[0];
		if (frameId === undefined) throw new Error("expected programmatic frame");

		// WHEN the frame runs without a window
		vi.stubGlobal("window", undefined);
		animation.run(frameId);
		vi.unstubAllGlobals();

		// THEN the base widths and smooth behavior are used
		expect(scrollTo).toHaveBeenCalledWith({
			left: BASE_TARGET_ONE_LEFT_PX,
			behavior: "smooth"
		});
	});

	it("ignores a resize completion when the page unmounts during realignment", () => {
		// GIVEN a resize handler whose track scroll assignment unmounts the page
		const animation = stubAnimationFrames();
		const testSubject = renderWithProviders(<LearnListPage />);
		const track = requireTrack(testSubject.container);
		act(() => animation.flushNext());
		Object.defineProperty(track, "scrollLeft", {
			configurable: true,
			get: () => 0,
			set: () => {
				testSubject.unmount();
			}
		});

		// WHEN the window resizes
		act(() => {
			window.dispatchEvent(new Event("resize"));
		});

		// THEN the update exits cleanly without touching the detached track
		expect(track.isConnected).toBe(false);
	});

	it("aligns the last card and disables next at the end", () => {
		// GIVEN a fixed clock and a carousel scrolled to the far edge
		const timeouts = stubWindowTimeouts();
		const clock = stubPerformanceNow();
		const { animation, testSubject, track, metrics, scrollTo } = mountCarousel();
		const previous = testSubject.getByRole("button", { name: "Previous lessons" });
		const next = testSubject.getByRole("button", { name: "Next lessons" });
		metrics.scrollLeft = TRACK_EDGE_SCROLL_PX;

		// WHEN the debounce settles at the last card
		fireEvent.scroll(track);
		act(() => timeouts.run(timeouts.entries[0]!.id));

		// THEN the last card becomes active and the next arrow disables
		expect(emphasizedCardIndex(track)).toBe(4);
		expect(previous).toBeEnabled();
		expect(next).toBeDisabled();
		act(() => animation.flushAll());
		expect(scrollTo).toHaveBeenCalledWith({
			left: TRACK_EDGE_SCROLL_PX,
			behavior: "smooth"
		});

		// WHEN scrollend reaches the last card and the move finalizes
		metrics.scrollLeft = TRACK_EDGE_SCROLL_PX;
		clock.advance(WIDTH_TRANSITION_MS);
		act(() => {
			track.dispatchEvent(new Event("scrollend"));
		});

		// THEN the arrow states stay at the edge
		expect(emphasizedCardIndex(track)).toBe(4);
		expect(previous).toBeEnabled();
		expect(next).toBeDisabled();
	});
});
