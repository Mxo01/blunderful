import { act, fireEvent } from "@testing-library/react";
import type { ReactNode } from "react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vite-plus/test";
import type { Lesson, LessonStep } from "@/lib/learn/types";
import { renderWithProviders } from "@/test/render";
import { LessonCarousel } from "./lesson-carousel";

const revealBox = vi.hoisted(() => ({ hidden: false }));

vi.mock("@/components/app/reveal", () => ({
	Reveal: ({ children, className }: { children: ReactNode; className?: string }) =>
		revealBox.hidden ? null : <div className={className}>{children}</div>
}));

vi.mock("./lesson-preview", () => ({
	LessonPreview: () => null
}));

const START_FEN = "rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1";
const CARD_COUNT = 5;
const BASE_CARD_WIDTH_PX = 300;
const SM_CARD_WIDTH_PX = 420;
const CAROUSEL_GAP_PX = 16;
const TRACK_PADDING_PX = 8;
const TRACK_CLIENT_WIDTH_PX = 500;
const BASE_TARGET_ONE_LEFT_PX = BASE_CARD_WIDTH_PX + CAROUSEL_GAP_PX;
const BASE_TARGET_TWO_LEFT_PX = 2 * BASE_TARGET_ONE_LEFT_PX;
const SM_TARGET_ONE_LEFT_PX = SM_CARD_WIDTH_PX + CAROUSEL_GAP_PX;
const TRACK_SCROLL_WIDTH_PX =
	TRACK_PADDING_PX * 2 + CARD_COUNT * BASE_CARD_WIDTH_PX + (CARD_COUNT - 1) * CAROUSEL_GAP_PX;
const MAX_SCROLL_PX = TRACK_SCROLL_WIDTH_PX - TRACK_CLIENT_WIDTH_PX;
const PROGRAMMATIC_SETTLE_FALLBACK_MS = 800;
const MANUAL_SETTLE_FALLBACK_MS = 200;
const SCROLL_TARGET_TOLERANCE_PX = 4;
const WIDE_FALLBACK_VIEWPORT_PX = 740;
const NARROW_FALLBACK_VIEWPORT_PX = 500;
const ROLE_REGION = "region";
const ROLE_BUTTON = "button";
const THEME_BASICS = "Basics";
const MEASURED_CARD_WIDTH_PX = 180;
const MEASURED_CARD_HEIGHT_PX = 150;
const MEASURED_WIDTH_EXPECTED_LEFT_PX = 180 + CAROUSEL_GAP_PX;
const MEASURED_HEIGHT_EXPECTED_LEFT_PX = 150 + CAROUSEL_GAP_PX;
const MISALIGNED_SCROLL_LEFT_PX = 50;
const NEAR_LAST_SCROLL_LEFT_PX = MAX_SCROLL_PX - SCROLL_TARGET_TOLERANCE_PX - 1;
const ALIGNED_MANUAL_SCROLL_PX = 2;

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

	return { request, cancel, flushNext, flushAll, run, pendingIds };
}

function stubWindowTimeouts() {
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

	return { entries, setTimeoutSpy, run };
}

function makeRect({
	left = 0,
	width = 0,
	height = 0
}: {
	left?: number;
	width?: number;
	height?: number;
} = {}): DOMRect {
	return {
		left,
		top: 0,
		right: left + width,
		bottom: height,
		width,
		height,
		x: left,
		y: 0,
		toJSON: () => ({})
	} as DOMRect;
}

function stubCardRect(
	element: Element,
	rect: { left?: number; width?: number; height?: number } = {}
) {
	Object.defineProperty(element, "getBoundingClientRect", {
		configurable: true,
		value: () => makeRect(rect)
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
		const surface = card.querySelector('[data-slot="card"]');
		return surface?.classList.contains("border-primary/50") ?? false;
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

function requireClickHandler(element: Element): () => void {
	const onClick = reactOnClick(element);
	if (!onClick) throw new Error("element has no click handler");
	return onClick;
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

function makeLessons(count = CARD_COUNT): Lesson[] {
	return Array.from({ length: count }, (_, index) =>
		makeLesson({ id: `lesson-${index}`, title: `Lesson ${index}` })
	);
}

interface MountCarouselOptions {
	title?: string;
	lessons?: readonly Lesson[];
	scrollLeft?: number;
	scrollWidth?: number;
	clientWidth?: number;
}

function mountCarousel({
	title = THEME_BASICS,
	lessons = makeLessons(),
	scrollLeft = 0,
	scrollWidth = TRACK_SCROLL_WIDTH_PX,
	clientWidth = TRACK_CLIENT_WIDTH_PX
}: MountCarouselOptions = {}) {
	const animation = stubAnimationFrames();
	const testSubject = renderWithProviders(
		<LessonCarousel
			title={title}
			lessons={lessons}
		/>
	);
	const track = requireTrack(testSubject.container);
	const metrics = stubScrollMetrics(track, { scrollWidth, clientWidth, scrollLeft });
	const scrollTo = stubScrollTo(track);
	act(() => animation.flushNext());
	return { animation, testSubject, track, metrics, scrollTo, lessons };
}

afterEach(() => {
	revealBox.hidden = false;
	vi.unstubAllGlobals();
	vi.restoreAllMocks();
});

beforeEach(() => {
	revealBox.hidden = false;
	stubMatchMedia();
});

describe("LessonCarousel", () => {
	it("renders fixed square cards with exercise labels, accessible regions and snap classes", () => {
		// GIVEN lessons with one, two and zero exercises
		const lessons = [
			makeLesson({
				id: "one",
				title: "One",
				summary: "First summary",
				steps: [makeStep({ line: ["e4"] })]
			}),
			makeLesson({
				id: "two",
				title: "Two",
				summary: "Second summary",
				steps: [makeStep({ line: ["e4"] }), makeStep({ line: ["e4", "e5"] })]
			}),
			makeLesson({
				id: "none",
				title: "None",
				summary: "No exercises",
				steps: [makeStep({ line: [] })]
			})
		];

		// WHEN the carousel renders
		const { testSubject, track } = mountCarousel({
			lessons,
			scrollWidth: MAX_SCROLL_PX + TRACK_CLIENT_WIDTH_PX,
			clientWidth: TRACK_CLIENT_WIDTH_PX
		});

		// THEN the heading names the region and the cards link to their lessons
		expect(testSubject.getByRole(ROLE_REGION, { name: THEME_BASICS })).toBeInTheDocument();
		expect(testSubject.getByRole("heading", { level: 2, name: THEME_BASICS })).toBeInTheDocument();
		const links = cardLinks(track);
		expect(links.map((link) => link.getAttribute("href"))).toEqual([
			"/learn/one",
			"/learn/two",
			"/learn/none"
		]);
		expect(links[0]).toHaveTextContent("One");
		expect(links[0]).toHaveTextContent("First summary");
		expect(links[0]).toHaveTextContent("1 step");
		expect(links[0]).not.toHaveTextContent("1 steps");
		expect(links[1]).toHaveTextContent("Two");
		expect(links[1]).toHaveTextContent("Second summary");
		expect(links[1]).toHaveTextContent("2 steps");
		expect(links[2]).toHaveTextContent("0 steps");

		// THEN every card keeps the same fixed square size, no width transition and snap alignment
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

		// THEN only the active first card is emphasized and the track uses mandatory snap
		expect(emphasizedCardIndex(track)).toBe(0);
		expect(links[0]?.querySelector('[data-slot="card"]')).toHaveClass("border-primary/50");
		expect(links[1]?.querySelector('[data-slot="card"]')).not.toHaveClass("border-primary/50");
		expect(track).toHaveClass("snap-x", "snap-mandatory");
		expect(track.className).not.toContain("snap-none");

		// THEN the previous arrow starts disabled and next is enabled by the scroll range
		expect(testSubject.getByRole(ROLE_BUTTON, { name: "Previous Basics lessons" })).toBeDisabled();
		expect(testSubject.getByRole(ROLE_BUTTON, { name: "Next Basics lessons" })).toBeEnabled();
	});

	it("emphasizes hovered and focused cards, ignores touch and keeps square cards unchanged", () => {
		// GIVEN a rendered carousel
		const { track } = mountCarousel();
		const links = cardLinks(track);
		const baseCardClass = links[0]?.parentElement?.className;

		// WHEN a mouse pointer enters the second card
		pointerOver(links[1]!, "mouse");

		// THEN the second card is emphasized while the fixed square card class stays identical
		expect(emphasizedCardIndex(track)).toBe(1);
		expect(links[1]?.querySelector('[data-slot="card"]')).toHaveClass("border-primary/50");
		expect(links[1]?.parentElement?.className).toBe(baseCardClass);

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

		// THEN hover stays empty and emphasis stays on the active card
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

		// WHEN one card is focused and another card is focused then blurred
		fireEvent.focus(links[1]!);
		fireEvent.focus(links[2]!);
		fireEvent.blur(links[1]!);

		// THEN the focused card keeps emphasis after the other blurs
		expect(emphasizedCardIndex(track)).toBe(2);

		// WHEN the focused card blurs
		fireEvent.blur(links[2]!);

		// THEN emphasis returns to the active card
		expect(emphasizedCardIndex(track)).toBe(0);
	});

	it("resets the track to the first card on mount and enables next when scrollable", () => {
		// GIVEN a track that starts scrolled away from the first card
		const { metrics, track, testSubject } = mountCarousel({
			scrollLeft: TRACK_SCROLL_WIDTH_PX
		});

		// THEN the mount frame resets to zero and the first card is active
		expect(metrics.scrollLeft).toBe(0);
		expect(emphasizedCardIndex(track)).toBe(0);
		expect(testSubject.getByRole(ROLE_BUTTON, { name: "Previous Basics lessons" })).toBeDisabled();
		expect(testSubject.getByRole(ROLE_BUTTON, { name: "Next Basics lessons" })).toBeEnabled();
	});

	it("settles an aligned manual scroll from scrollend and clears its pending timer", () => {
		// GIVEN a carousel with a pending manual debounce timer
		const { track, testSubject, scrollTo } = mountCarousel();
		const timeouts = stubWindowTimeouts();
		fireEvent.scroll(track);
		const manualTimer = timeouts.entries[0]!;
		expect(manualTimer.delay).toBe(MANUAL_SETTLE_FALLBACK_MS);

		// WHEN scrollend fires before the debounce timer
		act(() => {
			track.dispatchEvent(new Event("scrollend"));
		});

		// THEN the pending timer is cleared and no programmatic move starts
		expect(manualTimer.cleared).toBe(true);
		expect(timeouts.entries).toHaveLength(1);
		expect(scrollTo).not.toHaveBeenCalled();
		expect(emphasizedCardIndex(track)).toBe(0);
		expect(testSubject.getByRole(ROLE_BUTTON, { name: "Previous Basics lessons" })).toBeDisabled();
		expect(testSubject.getByRole(ROLE_BUTTON, { name: "Next Basics lessons" })).toBeEnabled();
	});

	it("debounces manual scrolls, realigns the nearest card and settles via scrollend", () => {
		// GIVEN a measurable carousel
		const { animation, testSubject, track, metrics, scrollTo } = mountCarousel();
		const timeouts = stubWindowTimeouts();
		const previous = testSubject.getByRole(ROLE_BUTTON, { name: "Previous Basics lessons" });
		const next = testSubject.getByRole(ROLE_BUTTON, { name: "Next Basics lessons" });

		// WHEN a manual scroll lands near the third card
		metrics.scrollLeft = BASE_TARGET_TWO_LEFT_PX - ALIGNED_MANUAL_SCROLL_PX;
		fireEvent.scroll(track);

		// THEN a debounce timer is scheduled without moving yet
		expect(timeouts.entries).toHaveLength(1);
		const firstTimer = timeouts.entries[0]!;
		expect(firstTimer.delay).toBe(MANUAL_SETTLE_FALLBACK_MS);
		expect(scrollTo).not.toHaveBeenCalled();

		// WHEN another scroll fires before the debounce expires
		fireEvent.scroll(track);

		// THEN the first timer is cleared and a fresh one is scheduled
		expect(firstTimer.cleared).toBe(true);
		expect(timeouts.entries).toHaveLength(2);
		const secondTimer = timeouts.entries[1]!;

		// WHEN the debounce timer fires
		act(() => timeouts.run(secondTimer.id));

		// THEN the nearest card becomes active and a programmatic move starts
		expect(emphasizedCardIndex(track)).toBe(2);
		expect(previous).toBeEnabled();
		expect(next).toBeEnabled();
		expect(track).toHaveClass("snap-none");
		expect(track.className).not.toContain("snap-x");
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

		// WHEN scrollend fires short of the target
		metrics.scrollLeft = 0;
		act(() => {
			track.dispatchEvent(new Event("scrollend"));
		});

		// THEN settlement is ignored and the fallback stays pending
		expect(fallback.cleared).toBe(false);
		expect(track).toHaveClass("snap-none");
		expect(emphasizedCardIndex(track)).toBe(2);

		// WHEN scrollend reaches the target
		metrics.scrollLeft = BASE_TARGET_TWO_LEFT_PX;
		act(() => {
			track.dispatchEvent(new Event("scrollend"));
		});

		// THEN the fallback is cleared, snap returns and hover is accepted again
		expect(fallback.cleared).toBe(true);
		expect(track).toHaveClass("snap-x", "snap-mandatory");
		expect(track.className).not.toContain("snap-none");
		expect(emphasizedCardIndex(track)).toBe(2);
		pointerOver(cardLinks(track)[0]!, "mouse");
		expect(emphasizedCardIndex(track)).toBe(0);
	});

	it("settles a programmatic move from its fallback timer when scrollend never fires", () => {
		// GIVEN a rendered carousel and the next arrow
		const { animation, testSubject, track, metrics, scrollTo } = mountCarousel();
		const timeouts = stubWindowTimeouts();
		const previous = testSubject.getByRole(ROLE_BUTTON, { name: "Previous Basics lessons" });
		const next = testSubject.getByRole(ROLE_BUTTON, { name: "Next Basics lessons" });

		// WHEN the next arrow is clicked
		fireEvent.click(next);

		// THEN the track drops snap while the fallback timer is pending
		expect(track).toHaveClass("snap-none");
		expect(timeouts.entries).toHaveLength(1);
		const fallback = timeouts.entries[0]!;
		expect(fallback.delay).toBe(PROGRAMMATIC_SETTLE_FALLBACK_MS);

		// WHEN the programmatic frame runs and the fallback timer fires without scrollend
		act(() => animation.flushAll());
		expect(scrollTo).toHaveBeenCalledWith({
			left: BASE_TARGET_ONE_LEFT_PX,
			behavior: "smooth"
		});
		metrics.scrollLeft = BASE_TARGET_ONE_LEFT_PX;
		act(() => timeouts.run(fallback.id));

		// THEN the move completes and the second card is active
		expect(fallback.cleared).toBe(true);
		expect(track).toHaveClass("snap-x", "snap-mandatory");
		expect(emphasizedCardIndex(track)).toBe(1);
		expect(previous).toBeEnabled();
		expect(next).toBeEnabled();
	});

	it("settles immediately on scrollend with auto behavior when reduced motion is preferred", () => {
		// GIVEN reduced motion is preferred
		stubMatchMedia({ reducedMotion: true });
		const { animation, testSubject, track, metrics, scrollTo } = mountCarousel();
		const timeouts = stubWindowTimeouts();

		// WHEN the next arrow is clicked and its frame runs
		fireEvent.click(testSubject.getByRole(ROLE_BUTTON, { name: "Next Basics lessons" }));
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
		expect(timeouts.entries[0]?.cleared).toBe(true);
		expect(track).toHaveClass("snap-x", "snap-mandatory");
		expect(emphasizedCardIndex(track)).toBe(1);
		expect(testSubject.getByRole(ROLE_BUTTON, { name: "Previous Basics lessons" })).toBeEnabled();
	});

	it("uses small-screen card widths when the breakpoint matches", () => {
		// GIVEN the small-screen breakpoint matches
		stubMatchMedia({ minWidthMatches: true });
		const { animation, testSubject, scrollTo } = mountCarousel();
		stubWindowTimeouts();

		// WHEN the next arrow is clicked and its frame runs
		fireEvent.click(testSubject.getByRole(ROLE_BUTTON, { name: "Next Basics lessons" }));
		act(() => animation.flushAll());

		// THEN the small-screen widths are used with smooth scrolling
		expect(scrollTo).toHaveBeenCalledWith({
			left: SM_TARGET_ONE_LEFT_PX,
			behavior: "smooth"
		});
	});

	it("uses wide fallback viewport widths when matchMedia is unavailable", () => {
		// GIVEN matchMedia is unavailable and the window is wide
		vi.stubGlobal("matchMedia", undefined);
		vi.spyOn(window, "innerWidth", "get").mockReturnValue(WIDE_FALLBACK_VIEWPORT_PX);
		const { animation, testSubject, scrollTo } = mountCarousel();
		stubWindowTimeouts();

		// WHEN the next arrow is clicked and its frame runs
		fireEvent.click(testSubject.getByRole(ROLE_BUTTON, { name: "Next Basics lessons" }));
		act(() => animation.flushAll());

		// THEN small-screen widths and smooth scroll are used
		expect(scrollTo).toHaveBeenCalledWith({
			left: SM_TARGET_ONE_LEFT_PX,
			behavior: "smooth"
		});
	});

	it("uses narrow fallback viewport widths when matchMedia is unavailable", () => {
		// GIVEN matchMedia is unavailable and the window is narrow
		vi.stubGlobal("matchMedia", undefined);
		vi.spyOn(window, "innerWidth", "get").mockReturnValue(NARROW_FALLBACK_VIEWPORT_PX);
		const { animation, testSubject, scrollTo } = mountCarousel();
		stubWindowTimeouts();

		// WHEN the next arrow is clicked and its frame runs
		fireEvent.click(testSubject.getByRole(ROLE_BUTTON, { name: "Next Basics lessons" }));
		act(() => animation.flushAll());

		// THEN base widths and smooth scroll are used
		expect(scrollTo).toHaveBeenCalledWith({
			left: BASE_TARGET_ONE_LEFT_PX,
			behavior: "smooth"
		});
	});

	it("uses base widths and smooth scroll when window is unavailable during the frame", () => {
		// GIVEN a pending programmatic frame
		const { animation, testSubject, scrollTo } = mountCarousel();
		stubWindowTimeouts();
		fireEvent.click(testSubject.getByRole(ROLE_BUTTON, { name: "Next Basics lessons" }));
		const frameId = animation.pendingIds()[0];
		if (frameId === undefined) throw new Error("expected programmatic frame");

		// WHEN the frame runs without a window
		vi.stubGlobal("window", undefined);
		animation.run(frameId);
		vi.unstubAllGlobals();

		// THEN base widths and smooth scrolling are used
		expect(scrollTo).toHaveBeenCalledWith({
			left: BASE_TARGET_ONE_LEFT_PX,
			behavior: "smooth"
		});
	});

	it.each([
		{
			name: "measured card width",
			width: MEASURED_CARD_WIDTH_PX,
			height: MEASURED_CARD_HEIGHT_PX,
			firstChildNull: false,
			expectedLeft: MEASURED_WIDTH_EXPECTED_LEFT_PX
		},
		{
			name: "measured card height",
			width: 0,
			height: MEASURED_CARD_HEIGHT_PX,
			firstChildNull: false,
			expectedLeft: MEASURED_HEIGHT_EXPECTED_LEFT_PX
		},
		{
			name: "zero card rectangle",
			width: 0,
			height: 0,
			firstChildNull: false,
			expectedLeft: BASE_TARGET_ONE_LEFT_PX
		},
		{
			name: "missing first card",
			width: 0,
			height: 0,
			firstChildNull: true,
			expectedLeft: BASE_TARGET_ONE_LEFT_PX
		}
	])(
		"measures $name and clamps the programmatic scroll",
		({ width, height, firstChildNull, expectedLeft }) => {
			// GIVEN a carousel whose first card reports the given rectangle
			const { animation, testSubject, track, scrollTo } = mountCarousel();
			stubWindowTimeouts();
			if (firstChildNull) {
				Object.defineProperty(track, "firstElementChild", {
					configurable: true,
					value: null
				});
			} else {
				const firstCard = track.children[0];
				if (!(firstCard instanceof HTMLElement)) throw new Error("expected first card element");
				stubCardRect(firstCard, { width, height });
			}

			// WHEN the next arrow is clicked and its frame runs
			fireEvent.click(testSubject.getByRole(ROLE_BUTTON, { name: "Next Basics lessons" }));
			act(() => animation.flushAll());

			// THEN the scroll uses the measured or fallback width
			expect(scrollTo).toHaveBeenCalledWith({ left: expectedLeft, behavior: "smooth" });
		}
	);

	it("scrolls to zero when the cards disappear before the programmatic frame", () => {
		// GIVEN a carousel whose cards are removed after the click
		const { animation, testSubject, track, scrollTo } = mountCarousel();
		const timeouts = stubWindowTimeouts();
		fireEvent.click(testSubject.getByRole(ROLE_BUTTON, { name: "Next Basics lessons" }));

		// WHEN the cards vanish and the frame runs
		track.replaceChildren();
		act(() => animation.flushAll());

		// THEN the frame scrolls to zero and unmount clears the fallback timer
		expect(scrollTo).toHaveBeenCalledWith({ left: 0, behavior: "smooth" });
		testSubject.unmount();
		expect(timeouts.entries[0]?.cleared).toBe(true);
	});

	it("renders an empty track with both arrows disabled", () => {
		// GIVEN no lessons
		const animation = stubAnimationFrames();
		const testSubject = renderWithProviders(
			<LessonCarousel
				title={THEME_BASICS}
				lessons={[]}
			/>
		);
		const track = requireTrack(testSubject.container);
		const metrics = stubScrollMetrics(track, { scrollWidth: 0, clientWidth: 0, scrollLeft: 0 });
		stubScrollTo(track);

		// WHEN the mount frame runs
		act(() => animation.flushNext());

		// THEN no cards render, the scroll stays at zero and both arrows are disabled
		expect(track.children).toHaveLength(0);
		expect(metrics.scrollLeft).toBe(0);
		expect(testSubject.getByRole(ROLE_BUTTON, { name: "Previous Basics lessons" })).toBeDisabled();
		expect(testSubject.getByRole(ROLE_BUTTON, { name: "Next Basics lessons" })).toBeDisabled();
	});

	it("guards a missing track on mount, resize and programmatic effects", () => {
		// GIVEN the reveal renders no track
		revealBox.hidden = true;
		const animation = stubAnimationFrames();
		const testSubject = renderWithProviders(
			<LessonCarousel
				title={THEME_BASICS}
				lessons={makeLessons()}
			/>
		);

		// WHEN the mount frame and a resize run without a track
		expect(testSubject.container.querySelector("ul")).toBeNull();
		expect(animation.request).toHaveBeenCalledTimes(1);
		act(() => animation.flushNext());
		act(() => {
			window.dispatchEvent(new Event("resize"));
		});

		// THEN both handlers exit cleanly
		testSubject.unmount();
		expect(animation.request).toHaveBeenCalledTimes(1);
	});

	it("ignores a programmatic request, scrollend and settle once the track disappears", () => {
		// GIVEN a rendered carousel with a visible track
		const animation = stubAnimationFrames();
		const testSubject = renderWithProviders(
			<LessonCarousel
				title={THEME_BASICS}
				lessons={makeLessons()}
			/>
		);
		const track = requireTrack(testSubject.container);
		stubScrollMetrics(track, {
			scrollWidth: TRACK_SCROLL_WIDTH_PX,
			clientWidth: TRACK_CLIENT_WIDTH_PX,
			scrollLeft: 0
		});
		const scrollTo = stubScrollTo(track);
		act(() => animation.flushNext());
		const timeouts = stubWindowTimeouts();
		const next = testSubject.getByRole(ROLE_BUTTON, { name: "Next Basics lessons" });
		const onClick = requireClickHandler(next);

		// WHEN the first move starts and then the track is hidden before the second move renders
		fireEvent.click(next);
		expect(track).toHaveClass("snap-none");
		const firstFallback = timeouts.entries[0]!;
		revealBox.hidden = true;
		act(() => onClick());

		// THEN the second request clears the first fallback and schedules no frame without a track
		expect(firstFallback.cleared).toBe(true);
		expect(timeouts.entries).toHaveLength(2);
		const secondFallback = timeouts.entries[1]!;
		expect(secondFallback.delay).toBe(PROGRAMMATIC_SETTLE_FALLBACK_MS);
		expect(animation.pendingIds()).toHaveLength(0);
		expect(scrollTo).not.toHaveBeenCalled();

		// WHEN the detached track dispatches scrollend
		act(() => {
			track.dispatchEvent(new Event("scrollend"));
		});

		// THEN it is ignored and the fallback stays pending
		expect(secondFallback.cleared).toBe(false);
		expect(scrollTo).not.toHaveBeenCalled();

		// WHEN the fallback fires without a track to update
		act(() => timeouts.run(secondFallback.id));

		// THEN it settles cleanly without scrolling
		expect(secondFallback.cleared).toBe(true);
		expect(scrollTo).not.toHaveBeenCalled();
	});

	it("cancels pending programmatic work on unmount and ignores late frames, timers and resizes", () => {
		// GIVEN a pending programmatic frame and fallback timer
		const { animation, testSubject, track, metrics, scrollTo } = mountCarousel();
		const timeouts = stubWindowTimeouts();
		fireEvent.click(testSubject.getByRole(ROLE_BUTTON, { name: "Next Basics lessons" }));
		const frameId = animation.pendingIds()[0];
		if (frameId === undefined) throw new Error("expected programmatic frame");
		const fallback = timeouts.entries[0]!;

		// WHEN the page unmounts before the frame and timer fire
		testSubject.unmount();

		// THEN the frame is cancelled and the fallback cleared
		expect(animation.cancel).toHaveBeenCalledWith(frameId);
		expect(fallback.cleared).toBe(true);

		// WHEN the stale frame, stale timer and resize events run after unmount
		act(() => {
			animation.run(frameId);
			timeouts.run(fallback.id);
		});
		metrics.scrollLeft = MISALIGNED_SCROLL_LEFT_PX;
		act(() => {
			window.dispatchEvent(new Event("resize"));
		});

		// THEN nothing scrolls and the resize listener is gone
		expect(scrollTo).not.toHaveBeenCalled();
		expect(metrics.scrollLeft).toBe(MISALIGNED_SCROLL_LEFT_PX);
		expect(track.isConnected).toBe(false);
	});

	it("cancels a pending manual timer on unmount and ignores its late callback", () => {
		// GIVEN a pending manual debounce timer
		const { testSubject, track, scrollTo } = mountCarousel();
		const timeouts = stubWindowTimeouts();
		fireEvent.scroll(track);
		const manualTimer = timeouts.entries[0]!;
		expect(manualTimer.delay).toBe(MANUAL_SETTLE_FALLBACK_MS);

		// WHEN the page unmounts before the timer fires
		testSubject.unmount();

		// THEN the timer is cleared and a late callback finds no track
		expect(manualTimer.cleared).toBe(true);
		act(() => timeouts.run(manualTimer.id));
		expect(scrollTo).not.toHaveBeenCalled();
	});

	it("cancels the initial reset frame on unmount and ignores its late callback", () => {
		// GIVEN a mounted carousel whose initial frame has not flushed
		const animation = stubAnimationFrames();
		const testSubject = renderWithProviders(
			<LessonCarousel
				title={THEME_BASICS}
				lessons={makeLessons()}
			/>
		);
		const track = requireTrack(testSubject.container);
		const scrollTo = stubScrollTo(track);
		const frameId = animation.pendingIds()[0];
		if (frameId === undefined) throw new Error("expected initial frame");

		// WHEN the page unmounts and the stale frame callback runs
		testSubject.unmount();
		expect(animation.cancel).toHaveBeenCalledWith(frameId);
		act(() => animation.run(frameId));

		// THEN the frame exits without touching the detached track
		expect(scrollTo).not.toHaveBeenCalled();
	});

	it("tracks touch state, ignores mid-touch scroll and scrollend, and debounces after touch end or cancel", () => {
		// GIVEN a rendered carousel
		const { track, scrollTo } = mountCarousel();
		const timeouts = stubWindowTimeouts();

		// WHEN a touch starts with no pending timer
		fireEvent.touchStart(track);

		// THEN scroll and scrollend during touch are ignored
		fireEvent.scroll(track);
		act(() => {
			track.dispatchEvent(new Event("scrollend"));
		});
		expect(timeouts.entries).toHaveLength(0);
		expect(scrollTo).not.toHaveBeenCalled();

		// WHEN the touch ends
		fireEvent.touchEnd(track);

		// THEN a manual settle timer is scheduled
		expect(timeouts.entries).toHaveLength(1);
		const firstTimer = timeouts.entries[0]!;
		expect(firstTimer.delay).toBe(MANUAL_SETTLE_FALLBACK_MS);

		// WHEN a scroll event fires before that timer
		fireEvent.scroll(track);

		// THEN the first timer is replaced by a fresh one
		expect(firstTimer.cleared).toBe(true);
		expect(timeouts.entries).toHaveLength(2);
		const secondTimer = timeouts.entries[1]!;

		// WHEN a new touch starts and its cleared timer runs late
		fireEvent.touchStart(track);
		expect(secondTimer.cleared).toBe(true);
		act(() => timeouts.run(secondTimer.id));

		// THEN the late callback exits while touching and no timer is queued again
		expect(timeouts.entries).toHaveLength(2);

		// WHEN a second touch is cancelled
		fireEvent.touchCancel(track);

		// THEN a fresh debounce timer is scheduled and settles the aligned first card
		expect(timeouts.entries).toHaveLength(3);
		const thirdTimer = timeouts.entries[2]!;
		expect(thirdTimer.delay).toBe(MANUAL_SETTLE_FALLBACK_MS);
		act(() => timeouts.run(thirdTimer.id));
		expect(scrollTo).not.toHaveBeenCalled();
	});

	it("clears a pending manual timer when navigation starts and ignores input while locked", () => {
		// GIVEN a pending manual debounce timer
		const { animation, testSubject, track, metrics, scrollTo } = mountCarousel();
		const timeouts = stubWindowTimeouts();
		fireEvent.scroll(track);
		const manualTimer = timeouts.entries[0]!;
		const next = testSubject.getByRole(ROLE_BUTTON, { name: "Next Basics lessons" });
		const links = cardLinks(track);

		// WHEN the next arrow is clicked
		fireEvent.click(next);

		// THEN the manual timer is cleared and a programmatic fallback is scheduled
		expect(manualTimer.cleared).toBe(true);
		expect(timeouts.entries).toHaveLength(2);
		expect(timeouts.entries[1]?.delay).toBe(PROGRAMMATIC_SETTLE_FALLBACK_MS);
		expect(emphasizedCardIndex(track)).toBe(1);
		expect(track).toHaveClass("snap-none");

		// WHEN scroll, scrollend, hover, focus, touch-end and the stale manual timer arrive while locked
		fireEvent.scroll(track);
		act(() => {
			track.dispatchEvent(new Event("scrollend"));
		});
		pointerOver(links[3]!, "mouse");
		fireEvent.focus(links[2]!);
		fireEvent.touchEnd(track);
		act(() => timeouts.run(manualTimer.id));

		// THEN they are ignored and no extra timer is queued
		expect(timeouts.entries).toHaveLength(2);
		expect(emphasizedCardIndex(track)).toBe(1);
		expect(timeouts.entries[1]?.cleared).toBe(false);

		// WHEN the programmatic frame runs and scrollend reaches the target
		act(() => animation.flushAll());
		expect(scrollTo).toHaveBeenCalledWith({
			left: BASE_TARGET_ONE_LEFT_PX,
			behavior: "smooth"
		});
		metrics.scrollLeft = BASE_TARGET_ONE_LEFT_PX;
		act(() => {
			track.dispatchEvent(new Event("scrollend"));
		});

		// THEN the move completes and hover works again
		expect(track).toHaveClass("snap-x", "snap-mandatory");
		pointerOver(links[2]!, "mouse");
		expect(emphasizedCardIndex(track)).toBe(2);
	});

	it("advances two cards on a rapid double click and ignores stale frames and timers", () => {
		// GIVEN a rendered carousel with a working next arrow
		const { animation, testSubject, track, scrollTo } = mountCarousel();
		const timeouts = stubWindowTimeouts();
		const next = testSubject.getByRole(ROLE_BUTTON, { name: "Next Basics lessons" });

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

		// THEN it scrolls to the second card
		expect(scrollTo).toHaveBeenCalledTimes(1);
		expect(scrollTo).toHaveBeenCalledWith({
			left: BASE_TARGET_TWO_LEFT_PX,
			behavior: "smooth"
		});

		// WHEN the second fallback timer fires
		act(() => timeouts.run(secondTimer.id));

		// THEN the second card remains active and hover works again
		expect(track).toHaveClass("snap-x", "snap-mandatory");
		expect(emphasizedCardIndex(track)).toBe(2);
		pointerOver(cardLinks(track)[1]!, "mouse");
		expect(emphasizedCardIndex(track)).toBe(1);
	});

	it("navigates back with the previous arrow and realigns the active card on resize", () => {
		// GIVEN a rendered carousel
		const { animation, testSubject, track, metrics, scrollTo } = mountCarousel();
		stubWindowTimeouts();
		const previous = testSubject.getByRole(ROLE_BUTTON, { name: "Previous Basics lessons" });
		const next = testSubject.getByRole(ROLE_BUTTON, { name: "Next Basics lessons" });

		// WHEN next moves to the second card and settles
		fireEvent.click(next);
		act(() => animation.flushAll());
		metrics.scrollLeft = BASE_TARGET_ONE_LEFT_PX;
		act(() => {
			track.dispatchEvent(new Event("scrollend"));
		});
		expect(emphasizedCardIndex(track)).toBe(1);
		expect(previous).toBeEnabled();
		expect(next).toBeEnabled();

		// WHEN next moves to the third card and settles
		fireEvent.click(next);
		act(() => animation.flushAll());
		metrics.scrollLeft = BASE_TARGET_TWO_LEFT_PX;
		act(() => {
			track.dispatchEvent(new Event("scrollend"));
		});
		expect(emphasizedCardIndex(track)).toBe(2);
		expect(scrollTo).toHaveBeenLastCalledWith({
			left: BASE_TARGET_TWO_LEFT_PX,
			behavior: "smooth"
		});

		// WHEN the window resizes after the track drifted away
		metrics.scrollLeft = MISALIGNED_SCROLL_LEFT_PX;
		act(() => {
			window.dispatchEvent(new Event("resize"));
		});

		// THEN the active card is realigned and the arrow states refresh
		expect(metrics.scrollLeft).toBe(BASE_TARGET_TWO_LEFT_PX);
		expect(emphasizedCardIndex(track)).toBe(2);
		expect(previous).toBeEnabled();
		expect(next).toBeEnabled();

		// WHEN previous moves back to the second card and settles
		fireEvent.click(previous);
		act(() => animation.flushAll());
		expect(scrollTo).toHaveBeenLastCalledWith({
			left: BASE_TARGET_ONE_LEFT_PX,
			behavior: "smooth"
		});
		metrics.scrollLeft = BASE_TARGET_ONE_LEFT_PX;
		act(() => {
			track.dispatchEvent(new Event("scrollend"));
		});

		// WHEN previous moves back to the first card and settles
		fireEvent.click(previous);
		act(() => animation.flushAll());
		expect(scrollTo).toHaveBeenLastCalledWith({ left: 0, behavior: "smooth" });
		metrics.scrollLeft = 0;
		act(() => {
			track.dispatchEvent(new Event("scrollend"));
		});

		// THEN the first card is active and previous is disabled
		expect(emphasizedCardIndex(track)).toBe(0);
		expect(previous).toBeDisabled();
		expect(next).toBeEnabled();
	});

	it("clamps the last card to the maximum scroll and disables next at the end", () => {
		// GIVEN a carousel scrolled near the far edge
		const { animation, testSubject, track, metrics, scrollTo } = mountCarousel();
		const timeouts = stubWindowTimeouts();
		const previous = testSubject.getByRole(ROLE_BUTTON, { name: "Previous Basics lessons" });
		const next = testSubject.getByRole(ROLE_BUTTON, { name: "Next Basics lessons" });
		metrics.scrollLeft = NEAR_LAST_SCROLL_LEFT_PX;

		// WHEN the manual debounce settles at the last card
		fireEvent.scroll(track);
		act(() => timeouts.run(timeouts.entries[0]!.id));

		// THEN the last card becomes active and next disables
		expect(emphasizedCardIndex(track)).toBe(4);
		expect(previous).toBeEnabled();
		expect(next).toBeDisabled();
		act(() => animation.flushAll());
		expect(scrollTo).toHaveBeenCalledWith({
			left: MAX_SCROLL_PX,
			behavior: "smooth"
		});

		// WHEN scrollend reaches the last card and settles
		metrics.scrollLeft = MAX_SCROLL_PX;
		act(() => {
			track.dispatchEvent(new Event("scrollend"));
		});

		// THEN the arrow states stay at the edge
		expect(track).toHaveClass("snap-x", "snap-mandatory");
		expect(emphasizedCardIndex(track)).toBe(4);
		expect(previous).toBeEnabled();
		expect(next).toBeDisabled();
	});

	it("ignores arrow clicks at the end of a single-card track and skips a detached handler", () => {
		// GIVEN a carousel with a single card that still reports a scroll range
		const timeouts = stubWindowTimeouts();
		const lessons = [
			makeLesson({ id: "solo", title: "Solo", summary: "Only card", steps: [makeStep()] })
		];
		const { testSubject, track, scrollTo } = mountCarousel({
			lessons,
			scrollWidth: MAX_SCROLL_PX + TRACK_CLIENT_WIDTH_PX,
			clientWidth: TRACK_CLIENT_WIDTH_PX
		});
		const previous = testSubject.getByRole(ROLE_BUTTON, { name: "Previous Basics lessons" });
		const next = testSubject.getByRole(ROLE_BUTTON, { name: "Next Basics lessons" });
		const nextOnClick = requireClickHandler(next);
		const previousOnClick = requireClickHandler(previous);

		// WHEN both handlers are invoked without moving past the only card
		act(() => {
			nextOnClick();
			previousOnClick();
		});

		// THEN nothing scrolls or schedules a fallback
		expect(scrollTo).not.toHaveBeenCalled();
		expect(timeouts.entries).toHaveLength(0);

		// WHEN every card is removed and the next arrow is clicked
		track.replaceChildren();
		fireEvent.click(next);

		// THEN the click still exits cleanly
		expect(scrollTo).not.toHaveBeenCalled();
		expect(timeouts.entries).toHaveLength(0);

		// WHEN the page unmounts and the stale handler runs again
		testSubject.unmount();
		act(() => nextOnClick());

		// THEN the detached handler exits without a track
		expect(scrollTo).not.toHaveBeenCalled();
		expect(timeouts.entries).toHaveLength(0);
	});

	it("removes a settled manual scroll timer when the cards disappear first", () => {
		// GIVEN a pending manual debounce timer
		const { track, scrollTo } = mountCarousel();
		const timeouts = stubWindowTimeouts();
		fireEvent.scroll(track);
		const manualTimer = timeouts.entries[0]!;

		// WHEN every card is removed before the debounce fires
		track.replaceChildren();
		act(() => timeouts.run(manualTimer.id));

		// THEN the settle exits without scheduling a move
		expect(scrollTo).not.toHaveBeenCalled();
		expect(timeouts.entries).toHaveLength(1);
	});

	it("settles cleanly when timer handles are unavailable", () => {
		// GIVEN timers return no handle
		vi.spyOn(window, "setTimeout").mockImplementation(
			(() => null) as unknown as typeof window.setTimeout
		);
		const { animation, testSubject, track, metrics, scrollTo } = mountCarousel();

		// WHEN the next arrow is clicked and its frame runs
		fireEvent.click(testSubject.getByRole(ROLE_BUTTON, { name: "Next Basics lessons" }));
		act(() => animation.flushAll());
		expect(scrollTo).toHaveBeenCalledTimes(1);

		// WHEN scrollend reaches the target without a stored timer handle
		metrics.scrollLeft = BASE_TARGET_ONE_LEFT_PX;
		act(() => {
			track.dispatchEvent(new Event("scrollend"));
		});

		// THEN the move finalizes and the target card is active
		expect(emphasizedCardIndex(track)).toBe(1);
		expect(testSubject.getByRole(ROLE_BUTTON, { name: "Previous Basics lessons" })).toBeEnabled();
	});
});
