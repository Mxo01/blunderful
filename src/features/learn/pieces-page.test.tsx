import { act, fireEvent } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vite-plus/test";
import type { PieceGuide } from "@/lib/learn/pieces";
import type { Lesson, PieceKind } from "@/lib/learn/types";
import { renderWithProviders } from "@/test/render";
import { PiecesPage } from "./pieces-page";

const guideBox = vi.hoisted(() => ({
	current: [] as PieceGuide[],
	original: [] as PieceGuide[]
}));

const lessonsBox = vi.hoisted(() => ({
	findForPiece: null as null | ((piece: PieceKind) => readonly Lesson[]),
	original: null as null | ((piece: PieceKind) => readonly Lesson[])
}));

vi.mock("@/lib/learn/pieces", async (importOriginal) => {
	const actual = await importOriginal<typeof import("@/lib/learn/pieces")>();
	guideBox.original = [...actual.PIECE_GUIDE];
	guideBox.current = [...actual.PIECE_GUIDE];
	return { ...actual, PIECE_GUIDE: guideBox.current };
});

vi.mock("@/lib/learn/lessons", async (importOriginal) => {
	const actual = await importOriginal<typeof import("@/lib/learn/lessons")>();
	lessonsBox.original = actual.lessonsForPiece;
	return {
		...actual,
		lessonsForPiece: (piece: PieceKind) => {
			const resolver = lessonsBox.findForPiece ?? actual.lessonsForPiece;
			return resolver(piece);
		}
	};
});

const PIECE_NAMES = ["Pawn", "Knight", "Bishop", "Rook", "Queen", "King"];
const VALUE_LABELS = ["1 point", "3 points", "3 points", "5 points", "9 points", "Priceless"];
const PIECE_LESSON_IDS = [
	"piece-pawn",
	"piece-knight",
	"piece-bishop",
	"piece-rook",
	"piece-queen",
	"piece-king"
];
const SLIDE_COUNT = 6;
const TRACK_LEFT_PX = 100;
const FIRST_SLIDE_LEFT_PX = 100;
const SECOND_SLIDE_LEFT_PX = 420;
const NEXT_SLIDE_DELTA_PX = SECOND_SLIDE_LEFT_PX - TRACK_LEFT_PX;
const DARK_THEME_CLASS = "dark";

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

function requireTrack(container: HTMLElement): HTMLUListElement {
	const track = container.querySelector<HTMLUListElement>("ul");
	if (!track) throw new Error("piece track not found");
	return track;
}

function slides(track: HTMLUListElement): HTMLElement[] {
	return Array.from(track.children).filter(
		(child): child is HTMLElement => child instanceof HTMLElement
	);
}

function slideWrappers(track: HTMLUListElement): HTMLElement[] {
	return slides(track).map((slide) => {
		const wrapper = slide.firstElementChild;
		if (!(wrapper instanceof HTMLElement)) throw new Error("slide wrapper missing");
		return wrapper;
	});
}

function activeDotIndex(container: HTMLElement): number {
	const dots = Array.from(container.querySelectorAll("span")).filter((span) =>
		span.className.includes("rounded-full")
	);
	return dots.findIndex((dot) => dot.className.includes("bg-primary"));
}

function dotElements(container: HTMLElement): HTMLSpanElement[] {
	return Array.from(container.querySelectorAll<HTMLSpanElement>("span")).filter((span) =>
		span.className.includes("rounded-full")
	);
}

function arrowButtons(name: "Previous piece" | "Next piece"): HTMLButtonElement[] {
	return Array.from(document.querySelectorAll<HTMLButtonElement>(`button[aria-label="${name}"]`));
}

function stubScrollBy(element: HTMLElement) {
	const scrollBy = vi.fn();
	Object.defineProperty(element, "scrollBy", {
		configurable: true,
		value: scrollBy
	});
	return scrollBy;
}

function reactOnClick(element: Element): (() => void) | undefined {
	const key = Object.keys(element).find((name) => name.startsWith("__reactProps$"));
	if (!key) return undefined;
	const props = (element as unknown as Record<string, unknown>)[key];
	if (!props || typeof props !== "object") return undefined;
	const onClick = (props as { onClick?: unknown }).onClick;
	return typeof onClick === "function" ? (onClick as () => void) : undefined;
}

afterEach(() => {
	document.documentElement.classList.remove(DARK_THEME_CLASS);
	vi.unstubAllGlobals();
	vi.restoreAllMocks();
});

beforeEach(() => {
	document.documentElement.classList.remove(DARK_THEME_CLASS);
	guideBox.current.splice(0, guideBox.current.length, ...guideBox.original);
	lessonsBox.findForPiece = null;
	stubMatchMedia();
});

describe("PiecesPage", () => {
	it("renders the guide slides, CTA links, dots and arrow states", () => {
		// GIVEN the real piece guide
		const animation = stubAnimationFrames();
		const guides = guideBox.original;

		// WHEN the page renders
		const testSubject = renderWithProviders(<PiecesPage />);
		const track = requireTrack(testSubject.container);

		// THEN the heading and back link are present
		expect(testSubject.getByRole("heading", { level: 1 })).toHaveTextContent("Meet the pieces");
		const back = testSubject.getByRole("link", { name: /Back to lessons/ });
		expect(back).toHaveAttribute("href", "/learn");
		const intro = testSubject.getByText(/What each piece is worth/);
		expect(intro.parentElement?.className).toContain("hidden md:block");

		// THEN six slides render in guide order with every field
		const renderedSlides = slides(track);
		expect(renderedSlides).toHaveLength(SLIDE_COUNT);
		expect(renderedSlides.map((slide) => slide.querySelector("h2")?.textContent)).toEqual(
			PIECE_NAMES
		);
		expect(renderedSlides.map((slide) => slide.querySelector("h2 + span")?.textContent)).toEqual(
			VALUE_LABELS
		);
		renderedSlides.forEach((slide, index) => {
			const guide = guides[index]!;
			expect(slide).toHaveTextContent(guide.summary);
			expect(slide).toHaveTextContent(guide.moves);
			expect(slide).toHaveTextContent(guide.captures);
			const subheadings = Array.from(slide.querySelectorAll("h3")).map(
				(heading) => heading.textContent
			);
			expect(subheadings).toEqual(["How it moves", "How it captures"]);
		});

		// THEN each slide explains how it moves and captures
		expect(testSubject.getAllByRole("heading", { level: 3 })).toHaveLength(SLIDE_COUNT * 2);

		// THEN each CTA links to its first lesson
		PIECE_NAMES.forEach((pieceName, index) => {
			const name = pieceName.toLowerCase();
			const cta = testSubject.getByRole("link", { name: `Start the ${name} lesson` });
			expect(cta).toHaveAttribute("href", `/learn/${PIECE_LESSON_IDS[index]}`);
		});

		// THEN the active slide and first dot are highlighted
		expect(slideWrappers(track)[0]?.className).toContain("opacity-100");
		for (const wrapper of slideWrappers(track).slice(1)) {
			expect(wrapper.className).toContain("opacity-70");
		}
		const dots = dotElements(testSubject.container);
		expect(dots).toHaveLength(SLIDE_COUNT);
		expect(dots[0]?.className).toContain("bg-primary");
		expect(dots[0]?.className).toContain("w-5");
		for (const dot of dots.slice(1)) {
			expect(dot.className).toContain("bg-muted-foreground/30");
			expect(dot.className).toContain("w-1.5");
		}

		// THEN both desktop and mobile arrow pairs exist with matching disabled states
		const previousButtons = testSubject.getAllByRole("button", { name: "Previous piece" });
		const nextButtons = testSubject.getAllByRole("button", { name: "Next piece" });
		expect(previousButtons).toHaveLength(2);
		expect(nextButtons).toHaveLength(2);
		for (const button of previousButtons) expect(button).toBeDisabled();
		for (const button of nextButtons) expect(button).toBeEnabled();
		const previousClasses = previousButtons.map((button) => button.className);
		expect(previousClasses.some((className) => className.includes("md:inline-flex"))).toBe(true);
		expect(previousClasses.some((className) => className.includes("md:hidden"))).toBe(true);
		expect(animation.request).toHaveBeenCalled();
	});

	it("renders the empty state when the guide has no pieces", () => {
		// GIVEN an empty piece guide
		guideBox.current.splice(0, guideBox.current.length);
		const animation = stubAnimationFrames();

		// WHEN the page renders
		const testSubject = renderWithProviders(<PiecesPage />);
		act(() => animation.flushNext());

		// THEN the empty state replaces the carousel
		expect(testSubject.getByText("No pieces yet")).toBeInTheDocument();
		expect(testSubject.getByText("The piece guide will show up here.")).toBeInTheDocument();
		expect(testSubject.container.querySelector("ul")).toBeNull();
		expect(testSubject.queryByRole("button", { name: "Next piece" })).toBeNull();
	});

	it("links to the lessons index when a piece has no lesson yet", () => {
		// GIVEN no lessons are available for any piece
		lessonsBox.findForPiece = () => [];

		// WHEN the page renders
		const testSubject = renderWithProviders(<PiecesPage />);

		// THEN every CTA falls back to the lessons index
		PIECE_NAMES.forEach((name) => {
			const cta = testSubject.getByRole("link", {
				name: `Start the ${name.toLowerCase()} lesson`
			});
			expect(cta).toHaveAttribute("href", "/learn");
		});
	});

	it("updates the active slide from scroll and resize geometry", () => {
		// GIVEN a track with slide positions and a non-HTML child
		const animation = stubAnimationFrames();
		const testSubject = renderWithProviders(<PiecesPage />);
		const track = requireTrack(testSubject.container);
		stubRect(track, 0);
		const renderedSlides = slides(track);
		const lefts = [-500, 20, 600, 900, 1200, 1500];
		renderedSlides.forEach((slide, index) => stubRect(slide, lefts[index] ?? 0));
		const svg = document.createElementNS("http://www.w3.org/2000/svg", "svg");
		stubRect(svg, 0);
		track.appendChild(svg);

		// WHEN the initial frame measures the nearest slide
		act(() => animation.flushNext());

		// THEN the second slide, dot and arrows reflect the active index
		expect(slideWrappers(track)[1]?.className).toContain("opacity-100");
		expect(slideWrappers(track)[0]?.className).toContain("opacity-70");
		expect(activeDotIndex(testSubject.container)).toBe(1);
		expect(dotElements(testSubject.container)[1]?.className).toContain("w-5");
		expect(dotElements(testSubject.container)[0]?.className).toContain("w-1.5");
		for (const button of arrowButtons("Previous piece")) expect(button).toBeEnabled();
		for (const button of arrowButtons("Next piece")) expect(button).toBeEnabled();

		// WHEN the slides move and the window resizes twice before the frame
		const resizeLefts = [800, 900, 600, 300, 5, 900];
		renderedSlides.forEach((slide, index) => stubRect(slide, resizeLefts[index] ?? 0));
		const requestsBefore = animation.request.mock.calls.length;
		act(() => {
			window.dispatchEvent(new Event("resize"));
			window.dispatchEvent(new Event("resize"));
		});
		expect(animation.request.mock.calls.length).toBe(requestsBefore + 1);
		act(() => animation.flushNext());

		// THEN the fifth slide becomes active
		expect(activeDotIndex(testSubject.container)).toBe(4);
		expect(slideWrappers(track)[4]?.className).toContain("opacity-100");
		expect(activeDotIndex(testSubject.container)).toBe(4);

		// WHEN the sixth slide becomes nearest and a resize runs
		const lastLefts = [900, 900, 900, 900, 900, 2];
		renderedSlides.forEach((slide, index) => stubRect(slide, lastLefts[index] ?? 0));
		act(() => {
			window.dispatchEvent(new Event("resize"));
		});
		act(() => animation.flushNext());

		// THEN the last slide is active and the next arrows disable
		expect(activeDotIndex(testSubject.container)).toBe(5);
		for (const button of arrowButtons("Next piece")) expect(button).toBeDisabled();
		for (const button of arrowButtons("Previous piece")) expect(button).toBeEnabled();

		// WHEN a scroll frame is pending and the page unmounts
		fireEvent.scroll(track);
		const frameId = animation.pendingIds()[0];
		if (frameId === undefined) throw new Error("expected pending scroll frame");
		testSubject.unmount();

		// THEN the frame is cancelled, resize is unsubscribed and the late frame exits
		expect(animation.cancel).toHaveBeenCalledWith(frameId);
		const requestsAfterUnmount = animation.request.mock.calls.length;
		act(() => animation.run(frameId));
		window.dispatchEvent(new Event("resize"));
		expect(animation.request.mock.calls.length).toBe(requestsAfterUnmount);
	});

	it("scrolls by the target slide delta with smooth, auto and fallback behavior", () => {
		// GIVEN a track with a target slide offset
		const animation = stubAnimationFrames();
		const testSubject = renderWithProviders(<PiecesPage />);
		const track = requireTrack(testSubject.container);
		stubRect(track, TRACK_LEFT_PX);
		const renderedSlides = slides(track);
		renderedSlides.forEach((slide, index) =>
			stubRect(slide, index === 1 ? SECOND_SLIDE_LEFT_PX : FIRST_SLIDE_LEFT_PX)
		);
		const scrollBy = stubScrollBy(track);
		act(() => animation.flushNext());
		const next = testSubject.getAllByRole("button", { name: "Next piece" })[0]!;

		// WHEN the next arrow is clicked normally
		fireEvent.click(next);

		// THEN the track scrolls by the slide delta smoothly
		expect(scrollBy).toHaveBeenCalledWith({
			left: NEXT_SLIDE_DELTA_PX,
			behavior: "smooth"
		});

		// WHEN reduced motion is preferred
		stubMatchMedia({ reducedMotion: true });
		fireEvent.click(next);

		// THEN the scroll uses auto behavior
		expect(scrollBy).toHaveBeenLastCalledWith({
			left: NEXT_SLIDE_DELTA_PX,
			behavior: "auto"
		});

		// WHEN matchMedia is unavailable
		vi.stubGlobal("matchMedia", undefined);
		fireEvent.click(next);

		// THEN the scroll falls back to smooth behavior
		expect(scrollBy).toHaveBeenLastCalledWith({
			left: NEXT_SLIDE_DELTA_PX,
			behavior: "smooth"
		});

		// WHEN the mobile next arrow is clicked
		fireEvent.click(testSubject.getAllByRole("button", { name: "Next piece" })[1]!);

		// THEN it performs the same scroll
		expect(scrollBy).toHaveBeenCalledTimes(4);
		expect(scrollBy).toHaveBeenLastCalledWith({
			left: NEXT_SLIDE_DELTA_PX,
			behavior: "smooth"
		});

		// WHEN window itself is unavailable during the click
		vi.stubGlobal("window", undefined);
		const onClick = reactOnClick(next);
		if (!onClick) throw new Error("next arrow has no click handler");
		onClick();
		vi.unstubAllGlobals();

		// THEN the scroll still falls back to smooth behavior
		expect(scrollBy).toHaveBeenLastCalledWith({
			left: NEXT_SLIDE_DELTA_PX,
			behavior: "smooth"
		});
	});

	it("scrolls back with both previous piece arrows", () => {
		// GIVEN the second slide is active
		const animation = stubAnimationFrames();
		const testSubject = renderWithProviders(<PiecesPage />);
		const track = requireTrack(testSubject.container);
		const previousDeltaPx = -80;
		stubRect(track, TRACK_LEFT_PX);
		const renderedSlides = slides(track);
		renderedSlides.forEach((slide, index) =>
			stubRect(slide, index === 1 ? TRACK_LEFT_PX : FIRST_SLIDE_LEFT_PX + previousDeltaPx)
		);
		const scrollBy = stubScrollBy(track);
		act(() => animation.flushNext());
		const previousButtons = testSubject.getAllByRole("button", { name: "Previous piece" });
		for (const button of previousButtons) expect(button).toBeEnabled();

		// WHEN each previous arrow is clicked
		fireEvent.click(previousButtons[0]!);
		fireEvent.click(previousButtons[1]!);

		// THEN both scroll by the negative slide delta
		expect(scrollBy).toHaveBeenCalledTimes(2);
		for (const call of scrollBy.mock.calls) {
			expect(call[0]).toEqual({ left: previousDeltaPx, behavior: "smooth" });
		}
	});

	it("ignores navigation when the target slide is missing", () => {
		// GIVEN a track missing every slide after the first
		const animation = stubAnimationFrames();
		const testSubject = renderWithProviders(<PiecesPage />);
		const track = requireTrack(testSubject.container);
		stubRect(track, 0);
		const scrollBy = stubScrollBy(track);
		act(() => animation.flushNext());
		while (track.children.length > 1) {
			const last = track.lastElementChild;
			if (!last) break;
			track.removeChild(last);
		}

		// WHEN the next arrow is clicked
		fireEvent.click(testSubject.getAllByRole("button", { name: "Next piece" })[0]!);

		// THEN no scroll runs
		expect(scrollBy).not.toHaveBeenCalled();
	});

	it("ignores navigation when the guide has no further piece", () => {
		// GIVEN the guide shrinks to one piece after render
		const animation = stubAnimationFrames();
		const testSubject = renderWithProviders(<PiecesPage />);
		const track = requireTrack(testSubject.container);
		stubRect(track, 0);
		slides(track).forEach((slide) => stubRect(slide, 0));
		const scrollBy = stubScrollBy(track);
		act(() => animation.flushNext());
		guideBox.current.splice(1);

		// WHEN the next arrow is clicked
		fireEvent.click(testSubject.getAllByRole("button", { name: "Next piece" })[0]!);

		// THEN the clamped target equals the active index and nothing scrolls
		expect(scrollBy).not.toHaveBeenCalled();
	});

	it("ignores arrow clicks after unmount when no track exists", () => {
		// GIVEN a rendered page and its next arrow handler
		const animation = stubAnimationFrames();
		const testSubject = renderWithProviders(<PiecesPage />);
		const next = testSubject.getAllByRole("button", { name: "Next piece" })[0]!;
		const onClick = reactOnClick(next);
		if (!onClick) throw new Error("next arrow has no click handler");

		// WHEN the page is unmounted and the handler runs again
		testSubject.unmount();
		onClick();

		// THEN nothing throws and the cancelled initial frame is safe to run
		const initialFrame = animation.pendingIds()[0];
		if (initialFrame !== undefined) animation.run(initialFrame);
		expect(animation.cancel).toHaveBeenCalled();
	});
});
