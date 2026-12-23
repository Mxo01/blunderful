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
	const request = vi.fn((callback: FrameRequestCallback) => {
		const id = nextId;
		nextId += 1;
		pending.set(id, callback);
		all.set(id, callback);
		return id;
	});
	const cancel = vi.fn((id: number) => {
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
	const entries: Array<{ id: number; callback: TimerHandler; cleared: boolean }> = [];
	const setTimeoutSpy = vi.spyOn(window, "setTimeout").mockImplementation(((
		handler: TimerHandler
	) => {
		const id = nextId;
		nextId += 1;
		entries.push({ id, callback: handler, cleared: false });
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
	const scrollTo = vi.fn();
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

afterEach(() => {
	vi.unstubAllGlobals();
	vi.restoreAllMocks();
});

beforeEach(() => {
	lessonsBox.current.splice(0, lessonsBox.current.length, ...lessonsBox.original);
	stubMatchMedia();
});

describe("LearnListPage", () => {
	it("renders the non-piece lessons with summaries, step counts and the pieces link", () => {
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

		// THEN the pieces link carries its label without an icon
		const piecesLink = testSubject.getByRole("link", { name: "Meet the pieces" });
		expect(piecesLink).toHaveAttribute("href", "/learn/pieces");
		expect(piecesLink.querySelector("svg")).toBeNull();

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

		// THEN both arrows start disabled before any scroll is measured
		const previous = testSubject.getByRole("button", { name: "Previous lessons" });
		const next = testSubject.getByRole("button", { name: "Next lessons" });
		expect(previous).toBeDisabled();
		expect(next).toBeDisabled();

		// THEN the fallback Reveal wrapper is visible without IntersectionObserver
		const reveal = testSubject.getByRole("heading", { level: 1 }).closest("[data-visible]");
		expect(reveal).toHaveAttribute("data-visible", "true");

		// WHEN scrollend fires while no programmatic scroll is active
		act(() => {
			track.dispatchEvent(new Event("scrollend"));
		});

		// THEN it is ignored
		expect(emphasizedCardIndex(track)).toBe(0);
	});

	it("renders the empty state when no lessons are available", () => {
		// GIVEN an empty lesson list
		lessonsBox.current.splice(0, lessonsBox.current.length);

		// WHEN the page renders
		const animation = stubAnimationFrames();
		const testSubject = renderWithProviders(<LearnListPage />);
		const requestsAfterMount = animation.request.mock.calls.length;
		act(() => animation.flushNext());

		// THEN the empty state is shown instead of the carousel
		expect(testSubject.getByText("No lessons yet")).toBeInTheDocument();
		expect(testSubject.getByText("New lessons will show up here.")).toBeInTheDocument();
		expect(testSubject.queryByRole("button", { name: "Next lessons" })).toBeNull();
		expect(testSubject.container.querySelector("ul")).toBeNull();

		// WHEN the window resizes without a track
		act(() => {
			window.dispatchEvent(new Event("resize"));
			animation.flushAll();
		});

		// THEN the resize schedules an update frame that exits cleanly
		expect(animation.request.mock.calls.length).toBe(requestsAfterMount + 1);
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
		const animation = stubAnimationFrames();
		const testSubject = renderWithProviders(<LearnListPage />);
		act(() => animation.flushNext());
		const track = requireTrack(testSubject.container);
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

		// WHEN the second card is focused and a different card blurs
		fireEvent.focus(links[2]!);
		fireEvent.blur(links[1]!);

		// THEN the focused card keeps emphasis
		expect(emphasizedCardIndex(track)).toBe(2);

		// WHEN the focused card blurs
		fireEvent.blur(links[2]!);

		// THEN emphasis returns to the active card
		expect(emphasizedCardIndex(track)).toBe(0);
	});

	it("tracks the active card and arrow states from scroll geometry", () => {
		// GIVEN a carousel with measurable card positions and a non-HTML child
		const animation = stubAnimationFrames();
		const testSubject = renderWithProviders(<LearnListPage />);
		const track = requireTrack(testSubject.container);
		const metrics = stubScrollMetrics(track, {
			scrollWidth: TRACK_SCROLL_WIDTH_PX,
			clientWidth: TRACK_CLIENT_WIDTH_PX,
			scrollLeft: 50
		});
		stubRect(track, 0);
		const cardLefts = [-400, -200, 10, 400, 700];
		Array.from(track.children).forEach((card, index) => {
			stubRect(card, cardLefts[index] ?? 0);
		});
		const svg = document.createElementNS("http://www.w3.org/2000/svg", "svg");
		stubRect(svg, 0);
		track.appendChild(svg);

		// WHEN the initial frame measures the scroll position
		act(() => animation.flushNext());

		// THEN the closest card becomes active and both arrows are enabled
		expect(emphasizedCardIndex(track)).toBe(2);
		expect(testSubject.getByRole("button", { name: "Previous lessons" })).toBeEnabled();
		expect(testSubject.getByRole("button", { name: "Next lessons" })).toBeEnabled();

		// WHEN the track scrolls to its far edge
		metrics.scrollLeft = TRACK_EDGE_SCROLL_PX;
		const requestsBefore = animation.request.mock.calls.length;
		fireEvent.scroll(track);
		fireEvent.scroll(track);
		expect(animation.request.mock.calls.length).toBe(requestsBefore + 1);
		act(() => animation.flushNext());

		// THEN the next arrow disables at the end while the previous stays enabled
		expect(testSubject.getByRole("button", { name: "Previous lessons" })).toBeEnabled();
		expect(testSubject.getByRole("button", { name: "Next lessons" })).toBeDisabled();
		expect(emphasizedCardIndex(track)).toBe(2);

		// WHEN another scroll frame is pending and the page unmounts
		fireEvent.scroll(track);
		const pendingFrameId = animation.pendingIds()[0];
		if (pendingFrameId === undefined) throw new Error("expected a pending scroll frame");
		testSubject.unmount();

		// THEN the frame is cancelled and a late callback exits without a track
		expect(animation.cancel).toHaveBeenCalledWith(pendingFrameId);
		const requestsAfterUnmount = animation.request.mock.calls.length;
		act(() => animation.run(pendingFrameId));
		window.dispatchEvent(new Event("resize"));
		expect(animation.request.mock.calls.length).toBe(requestsAfterUnmount);
	});

	it("locks programmatic scrolling, scrolls to the next card and settles on the fallback timer", () => {
		// GIVEN a carousel with a working next arrow
		const animation = stubAnimationFrames();
		const timeouts = stubWindowTimeouts();
		stubPerformanceNow();
		const testSubject = renderWithProviders(<LearnListPage />);
		const track = requireTrack(testSubject.container);
		const metrics = stubScrollMetrics(track, {
			scrollWidth: TRACK_SCROLL_WIDTH_PX,
			clientWidth: TRACK_CLIENT_WIDTH_PX,
			scrollLeft: 0
		});
		stubRect(track, 0);
		Array.from(track.children).forEach((card) => stubRect(card, 0));
		const scrollTo = stubScrollTo(track);
		act(() => animation.flushNext());
		const links = cardLinks(track);
		const next = testSubject.getByRole("button", { name: "Next lessons" });

		// WHEN the next arrow is clicked
		fireEvent.click(next);

		// THEN the carousel locks, snaps off and emphasizes the target card
		expect(track.className).toContain("snap-none");
		expect(track.className).not.toContain("snap-x");
		expect(emphasizedCardIndex(track)).toBe(1);
		expect(timeouts.entries).toHaveLength(1);
		const fallback = timeouts.entries[0]!;

		// WHEN scroll, hover and focus events arrive while locked
		const requestsWhileLocked = animation.request.mock.calls.length;
		fireEvent.scroll(track);
		pointerOver(links[3]!, "mouse");
		fireEvent.focus(links[2]!);

		// THEN they are ignored and no scroll frame is queued
		expect(animation.request.mock.calls.length).toBe(requestsWhileLocked);
		expect(emphasizedCardIndex(track)).toBe(1);

		// WHEN scrollend fires before the programmatic target is known
		act(() => {
			track.dispatchEvent(new Event("scrollend"));
		});

		// THEN it is ignored without clearing the fallback
		expect(fallback.cleared).toBe(false);
		expect(track.className).toContain("snap-none");

		// WHEN the programmatic frame runs
		act(() => animation.flushAll());

		// THEN it scrolls smoothly to the computed offset
		expect(scrollTo).toHaveBeenCalledTimes(1);
		expect(scrollTo).toHaveBeenCalledWith({
			left: BASE_TARGET_ONE_LEFT_PX,
			behavior: "smooth"
		});

		// WHEN scrollend fires while the track is not near the target
		act(() => {
			track.dispatchEvent(new Event("scrollend"));
		});

		// THEN the settlement is ignored
		expect(timeouts.entries).toHaveLength(1);
		expect(fallback.cleared).toBe(false);
		expect(track.className).toContain("snap-none");

		// WHEN the track reaches the target and scrollend fires
		metrics.scrollLeft = BASE_TARGET_ONE_LEFT_PX;
		act(() => {
			track.dispatchEvent(new Event("scrollend"));
		});

		// THEN the fallback timer is replaced by a shortened settle timer
		expect(fallback.cleared).toBe(true);
		expect(timeouts.clearTimeoutSpy).toHaveBeenCalledWith(fallback.id);
		expect(timeouts.entries).toHaveLength(2);
		const settle = timeouts.entries[1]!;
		expect(track.className).toContain("snap-none");

		// WHEN the settle timer fires
		act(() => timeouts.run(settle.id));

		// THEN the carousel unlocks, restores snap and keeps the target active
		expect(track.className).toContain("snap-x");
		expect(track.className).toContain("snap-mandatory");
		expect(emphasizedCardIndex(track)).toBe(1);
		expect(timeouts.clearTimeoutSpy).toHaveBeenCalledWith(settle.id);
		expect(testSubject.getByRole("button", { name: "Previous lessons" })).toBeEnabled();
		expect(testSubject.getByRole("button", { name: "Next lessons" })).toBeEnabled();

		// WHEN a pointer hovers after unlocking
		pointerOver(links[2]!, "mouse");

		// THEN hover is accepted again
		expect(emphasizedCardIndex(track)).toBe(2);
	});

	it("settles immediately on scrollend when reduced motion is preferred", () => {
		// GIVEN reduced motion and a fixed clock
		stubMatchMedia({ reducedMotion: true });
		stubPerformanceNow();
		const animation = stubAnimationFrames();
		const timeouts = stubWindowTimeouts();
		const testSubject = renderWithProviders(<LearnListPage />);
		const track = requireTrack(testSubject.container);
		const metrics = stubScrollMetrics(track, {
			scrollWidth: TRACK_SCROLL_WIDTH_PX,
			clientWidth: TRACK_CLIENT_WIDTH_PX,
			scrollLeft: 0
		});
		Array.from(track.children).forEach((card) => stubRect(card, 0));
		const scrollTo = stubScrollTo(track);
		act(() => animation.flushNext());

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
		expect(track.className).toContain("snap-x");
		expect(emphasizedCardIndex(track)).toBe(1);
	});

	it("falls back to small-screen and smooth-scroll behavior without matchMedia", () => {
		// GIVEN matchMedia is unavailable and the window is wide
		vi.stubGlobal("matchMedia", undefined);
		vi.spyOn(window, "innerWidth", "get").mockReturnValue(740);
		const animation = stubAnimationFrames();
		stubPerformanceNow();
		const testSubject = renderWithProviders(<LearnListPage />);
		const track = requireTrack(testSubject.container);
		stubScrollMetrics(track, {
			scrollWidth: SM_TRACK_SCROLL_WIDTH_PX,
			clientWidth: TRACK_CLIENT_WIDTH_PX,
			scrollLeft: 0
		});
		Array.from(track.children).forEach((card) => stubRect(card, 0));
		const scrollTo = stubScrollTo(track);
		act(() => animation.flushNext());

		// WHEN the next arrow is clicked on a wide viewport
		fireEvent.click(testSubject.getByRole("button", { name: "Next lessons" }));
		act(() => animation.flushAll());

		// THEN the small-screen card widths and smooth scroll are used
		expect(scrollTo).toHaveBeenCalledWith({
			left: SM_TARGET_ONE_LEFT_PX,
			behavior: "smooth"
		});
	});

	it("uses small-screen widths when matchMedia reports a wide viewport", () => {
		// GIVEN the small-screen breakpoint matches
		stubMatchMedia({ minWidthMatches: true });
		const animation = stubAnimationFrames();
		stubPerformanceNow();
		const testSubject = renderWithProviders(<LearnListPage />);
		const track = requireTrack(testSubject.container);
		stubScrollMetrics(track, {
			scrollWidth: SM_TRACK_SCROLL_WIDTH_PX,
			clientWidth: TRACK_CLIENT_WIDTH_PX,
			scrollLeft: 0
		});
		Array.from(track.children).forEach((card) => stubRect(card, 0));
		const scrollTo = stubScrollTo(track);
		act(() => animation.flushNext());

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
		const animation = stubAnimationFrames();
		stubPerformanceNow();
		const testSubject = renderWithProviders(<LearnListPage />);
		const track = requireTrack(testSubject.container);
		stubScrollMetrics(track, {
			scrollWidth: TRACK_SCROLL_WIDTH_PX,
			clientWidth: TRACK_CLIENT_WIDTH_PX,
			scrollLeft: 0
		});
		stubRect(track, 0);
		const cards = Array.from(track.children);
		cards.forEach((card) => stubRect(card, 0, 0));
		stubRect(cards[0]!, 0, MEASURED_CARD_HEIGHT_PX);
		stubRect(cards[1]!, 0, 0);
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
		const animation = stubAnimationFrames();
		stubPerformanceNow();
		const testSubject = renderWithProviders(<LearnListPage />);
		const track = requireTrack(testSubject.container);
		stubScrollMetrics(track, {
			scrollWidth: TRACK_SCROLL_WIDTH_PX,
			clientWidth: TRACK_CLIENT_WIDTH_PX,
			scrollLeft: 0
		});
		Array.from(track.children).forEach((card) => stubRect(card, 0));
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
		const animation = stubAnimationFrames();
		stubPerformanceNow();
		const timeouts = stubWindowTimeouts();
		const testSubject = renderWithProviders(<LearnListPage />);
		const track = requireTrack(testSubject.container);
		stubScrollMetrics(track, {
			scrollWidth: TRACK_SCROLL_WIDTH_PX,
			clientWidth: TRACK_CLIENT_WIDTH_PX,
			scrollLeft: 0
		});
		Array.from(track.children).forEach((card) => stubRect(card, 0));
		const scrollTo = stubScrollTo(track);
		act(() => animation.flushNext());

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

	it("ignores arrow clicks when the target would not change", () => {
		// GIVEN a carousel where only one card remains
		const animation = stubAnimationFrames();
		const timeouts = stubWindowTimeouts();
		const testSubject = renderWithProviders(<LearnListPage />);
		const track = requireTrack(testSubject.container);
		stubScrollMetrics(track, {
			scrollWidth: TRACK_SCROLL_WIDTH_PX,
			clientWidth: TRACK_CLIENT_WIDTH_PX,
			scrollLeft: 50
		});
		stubRect(track, 0);
		Array.from(track.children).forEach((card) => stubRect(card, 0));
		const scrollTo = stubScrollTo(track);
		act(() => animation.flushNext());
		trimChildrenTo(track, 1);

		// WHEN the next arrow is clicked
		fireEvent.click(testSubject.getByRole("button", { name: "Next lessons" }));

		// THEN nothing scrolls or locks
		expect(scrollTo).not.toHaveBeenCalled();
		expect(timeouts.entries).toHaveLength(0);
		expect(track.className).toContain("snap-x");
	});

	it("ignores arrow clicks when the track has no cards", () => {
		// GIVEN a track whose cards were removed from the DOM
		const animation = stubAnimationFrames();
		const timeouts = stubWindowTimeouts();
		const testSubject = renderWithProviders(<LearnListPage />);
		const track = requireTrack(testSubject.container);
		stubScrollMetrics(track, {
			scrollWidth: TRACK_SCROLL_WIDTH_PX,
			clientWidth: TRACK_CLIENT_WIDTH_PX,
			scrollLeft: 0
		});
		const scrollTo = stubScrollTo(track);
		act(() => animation.flushNext());
		track.replaceChildren();

		// WHEN the next arrow is clicked
		fireEvent.click(testSubject.getByRole("button", { name: "Next lessons" }));

		// THEN nothing scrolls or locks
		expect(scrollTo).not.toHaveBeenCalled();
		expect(timeouts.entries).toHaveLength(0);
		expect(track.className).toContain("snap-x");
	});

	it("advances two cards on a rapid double click and ignores stale frames and timers", () => {
		// GIVEN a carousel ready to scroll
		const animation = stubAnimationFrames();
		const timeouts = stubWindowTimeouts();
		stubPerformanceNow();
		const testSubject = renderWithProviders(<LearnListPage />);
		const track = requireTrack(testSubject.container);
		stubScrollMetrics(track, {
			scrollWidth: TRACK_SCROLL_WIDTH_PX,
			clientWidth: TRACK_CLIENT_WIDTH_PX,
			scrollLeft: 0
		});
		Array.from(track.children).forEach((card) => stubRect(card, 0));
		const scrollTo = stubScrollTo(track);
		act(() => animation.flushNext());
		const next = testSubject.getByRole("button", { name: "Next lessons" });

		// WHEN the next arrow is clicked twice before the first frame runs
		fireEvent.click(next);
		const firstFrameId = animation.pendingIds()[0];
		if (firstFrameId === undefined) throw new Error("expected first programmatic frame");
		const firstTimer = timeouts.entries[0]!;
		fireEvent.click(next);

		// THEN the first frame was cancelled and the first timer was cleared
		expect(animation.cancel).toHaveBeenCalledWith(firstFrameId);
		expect(firstTimer.cleared).toBe(true);
		expect(timeouts.entries).toHaveLength(2);
		const secondTimer = timeouts.entries[1]!;

		// WHEN the stale frame and stale timer callback run anyway
		act(() => {
			animation.run(firstFrameId);
			timeouts.run(firstTimer.id);
		});

		// THEN they do nothing and the carousel stays locked
		expect(scrollTo).not.toHaveBeenCalled();
		expect(track.className).toContain("snap-none");
		expect(secondTimer.cleared).toBe(false);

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

		// THEN the second card is active and the carousel unlocks
		expect(emphasizedCardIndex(track)).toBe(2);
		expect(track.className).toContain("snap-x");
	});

	it("cancels pending programmatic work on unmount", () => {
		// GIVEN a carousel with a pending programmatic frame and fallback timer
		const animation = stubAnimationFrames();
		const timeouts = stubWindowTimeouts();
		stubPerformanceNow();
		const testSubject = renderWithProviders(<LearnListPage />);
		const track = requireTrack(testSubject.container);
		stubScrollMetrics(track, {
			scrollWidth: TRACK_SCROLL_WIDTH_PX,
			clientWidth: TRACK_CLIENT_WIDTH_PX,
			scrollLeft: 0
		});
		Array.from(track.children).forEach((card) => stubRect(card, 0));
		act(() => animation.flushNext());
		fireEvent.click(testSubject.getByRole("button", { name: "Next lessons" }));
		const frameId = animation.pendingIds()[0];
		if (frameId === undefined) throw new Error("expected programmatic frame");
		const timer = timeouts.entries[0]!;
		const requestsBeforeUnmount = animation.request.mock.calls.length;

		// WHEN the page unmounts before the frame and timer fire
		testSubject.unmount();

		// THEN the frame and timer are cancelled and no resize frame is queued
		expect(animation.cancel).toHaveBeenCalledWith(frameId);
		expect(timer.cleared).toBe(true);
		window.dispatchEvent(new Event("resize"));
		expect(animation.request.mock.calls.length).toBe(requestsBeforeUnmount);
	});

	it("scrolls back with the previous arrow", () => {
		// GIVEN the second card is active and measurable
		const animation = stubAnimationFrames();
		const timeouts = stubWindowTimeouts();
		stubPerformanceNow();
		const testSubject = renderWithProviders(<LearnListPage />);
		const track = requireTrack(testSubject.container);
		const metrics = stubScrollMetrics(track, {
			scrollWidth: TRACK_SCROLL_WIDTH_PX,
			clientWidth: TRACK_CLIENT_WIDTH_PX,
			scrollLeft: 100
		});
		stubRect(track, 0);
		const cardLefts = [-300, 10, 300, 600, 900];
		Array.from(track.children).forEach((card, index) => {
			stubRect(card, cardLefts[index] ?? 0);
		});
		const scrollTo = stubScrollTo(track);
		act(() => animation.flushNext());
		expect(emphasizedCardIndex(track)).toBe(1);
		const previous = testSubject.getByRole("button", { name: "Previous lessons" });
		expect(previous).toBeEnabled();

		// WHEN the previous arrow is clicked
		fireEvent.click(previous);

		// THEN the carousel locks and scrolls to the first card
		expect(track.className).toContain("snap-none");
		expect(emphasizedCardIndex(track)).toBe(0);
		act(() => animation.flushAll());
		expect(scrollTo).toHaveBeenCalledWith({ left: 0, behavior: "smooth" });

		// WHEN the fallback timer fires after the track reached the first card
		metrics.scrollLeft = 0;
		act(() => timeouts.run(timeouts.entries[0]!.id));

		// THEN the first card stays active and snap is restored
		expect(emphasizedCardIndex(track)).toBe(0);
		expect(track.className).toContain("snap-x");
		expect(previous).toBeDisabled();
	});

	it("settles cleanly when the timer handle is unavailable", () => {
		// GIVEN timers return no handle and the clock is fixed
		const animation = stubAnimationFrames();
		const timeouts = stubWindowTimeouts({ returnNull: true });
		const clock = stubPerformanceNow();
		const testSubject = renderWithProviders(<LearnListPage />);
		const track = requireTrack(testSubject.container);
		const metrics = stubScrollMetrics(track, {
			scrollWidth: TRACK_SCROLL_WIDTH_PX,
			clientWidth: TRACK_CLIENT_WIDTH_PX,
			scrollLeft: 0
		});
		Array.from(track.children).forEach((card) => stubRect(card, 0));
		const scrollTo = stubScrollTo(track);
		act(() => animation.flushNext());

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

		// THEN the carousel finalizes and unlocks
		expect(track.className).toContain("snap-x");
		expect(emphasizedCardIndex(track)).toBe(1);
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

	it("uses base widths and smooth scroll when window is unavailable in the frame", () => {
		// GIVEN a pending programmatic frame
		const animation = stubAnimationFrames();
		stubPerformanceNow();
		const testSubject = renderWithProviders(<LearnListPage />);
		const track = requireTrack(testSubject.container);
		stubScrollMetrics(track, {
			scrollWidth: TRACK_SCROLL_WIDTH_PX,
			clientWidth: TRACK_CLIENT_WIDTH_PX,
			scrollLeft: 0
		});
		Array.from(track.children).forEach((card) => stubRect(card, 0));
		const scrollTo = stubScrollTo(track);
		act(() => animation.flushNext());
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
});
