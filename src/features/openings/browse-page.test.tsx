import { act, fireEvent, within } from "@testing-library/react";
import type { ReactNode } from "react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vite-plus/test";
import { firstMoveFen } from "@/lib/openings/context";
import { ECO_VOLUMES, ECO_VOLUME_LABELS } from "@/lib/openings/dataset";
import type { Opening } from "@/lib/openings/types";
import { renderWithProviders } from "@/test/render";
import { OpeningsBrowsePage } from "./browse-page";
import { CARD_REVEAL_BATCH, CARD_REVEAL_STAGGER_MS, STAGGER } from "./motion";
import type { OpeningsLoadState } from "./use-openings";

const openingsBox = vi.hoisted(() => ({
	state: { status: "loading" } as OpeningsLoadState,
	retry: vi.fn<() => void>()
}));

vi.mock("./use-openings", () => ({
	useOpenings: () => ({ state: openingsBox.state, retry: openingsBox.retry })
}));

vi.mock("./mini-board", () => ({
	MiniBoard: ({ fen, className }: { fen: string; className: string }) => (
		<div
			data-testid="mini-board"
			data-fen={fen}
			className={className}
		/>
	)
}));

vi.mock("@/components/app/reveal", () => ({
	Reveal: ({
		children,
		delay = 0,
		className
	}: {
		children: ReactNode;
		delay?: number;
		className?: string;
	}) => (
		<div
			data-testid="reveal"
			data-delay={delay}
			className={className}
		>
			{children}
		</div>
	)
}));

const PAGE_SIZE = 36;
const LOAD_MARGIN = "400px 0px";
const MINI_BOARD_HOVER_SCALE = "motion-safe:group-hover:scale-[1.06]";
const MINI_BOARD_FOCUS_SCALE = "motion-safe:group-focus-visible:scale-[1.06]";
const DRILL_HREF = "/learn/openings/drill";
const ERROR_MESSAGE = "Failed to load openings: HTTP 500";
const EMPTY_SEARCH = "no-such-opening";
const SEARCH_TERM = "SICILIAN";
const ECO_SEARCH_TERM = "c50";
const MATCH_ALL_QUERY = "O";
const KEEP_QUERY = "Keep";
const REVEAL_CARD_COUNT = 10;
const LARGE_COUNT = 40;
const HUGE_COUNT = 80;
const KEEP_COUNT = 50;
const FIRST_CARD_ECO = "B90";
const SEARCH_PLACEHOLDER = "Search by name or ECO";
const EMPTY_TITLE = "No openings found";
const EMPTY_BODY = "Try another name or ECO code, or clear the filters.";

function makeOpening(overrides: Partial<Opening> = {}): Opening {
	return {
		id: "opening-1",
		eco: "C50",
		name: "Italian Game",
		pgn: "1. e4 e5",
		uci: "e2e4 e7e5",
		epd: "rnbqkbnr/pppp1ppp/8/4p3/4P3/8/PPPP1PPP/RNBQKBNR w KQkq -",
		...overrides
	};
}

const SICILIAN_NAJDORF = makeOpening({
	id: "sicilian-najdorf",
	eco: "B90",
	name: "Sicilian Defense: Najdorf",
	pgn: "1. e4 c5 2. Nf3"
});
const SICILIAN_DRAGON = makeOpening({
	id: "sicilian-dragon",
	eco: "B70",
	name: "Sicilian Defense: Dragon",
	pgn: "1. e4 c5 2. Nf3 d6"
});
const ITALIAN_GAME = makeOpening({
	id: "italian-game",
	eco: "C50",
	name: "Italian Game",
	pgn: "1. e4 e5"
});
const FRENCH_DEFENSE = makeOpening({
	id: "french-defense",
	eco: "C00",
	name: "French Defense",
	pgn: "1. e4 e6"
});
const MYSTERY_LINE = makeOpening({
	id: "mystery-line",
	eco: "Z99",
	name: "Mystery Line",
	pgn: "1. e4"
});
const SAMPLE_OPENINGS: readonly Opening[] = [
	SICILIAN_NAJDORF,
	ITALIAN_GAME,
	SICILIAN_DRAGON,
	FRENCH_DEFENSE
];

function manyOpenings(count: number, nameFor: (index: number) => string): Opening[] {
	return Array.from({ length: count }, (_, index) => {
		const number = String(index + 1).padStart(2, "0");
		return makeOpening({
			id: `line-${number}`,
			eco: "C50",
			name: nameFor(index),
			pgn: "1. e4 e5"
		});
	});
}

function numberedNames(index: number): string {
	return `Openings: Line ${String(index + 1).padStart(2, "0")}`;
}

interface ObserverRecord {
	callback: IntersectionObserverCallback;
	options: IntersectionObserverInit | undefined;
	observe: ReturnType<typeof vi.fn<(target: Element) => void>>;
	disconnect: ReturnType<typeof vi.fn<() => void>>;
}

function stubIntersectionObserver() {
	const observers: ObserverRecord[] = [];
	class MockIntersectionObserver {
		readonly callback: IntersectionObserverCallback;
		readonly options: IntersectionObserverInit | undefined;
		readonly observe = vi.fn<(target: Element) => void>();
		readonly disconnect = vi.fn<() => void>();
		readonly unobserve = vi.fn<(target: Element) => void>();

		constructor(callback: IntersectionObserverCallback, options?: IntersectionObserverInit) {
			this.callback = callback;
			this.options = options;
			observers.push({
				callback,
				options,
				observe: this.observe,
				disconnect: this.disconnect
			});
		}
	}
	vi.stubGlobal("IntersectionObserver", MockIntersectionObserver);
	return observers;
}

function fireIntersection(observer: ObserverRecord, isIntersecting: boolean) {
	act(() => {
		observer.callback(
			[{ isIntersecting } as IntersectionObserverEntry],
			{} as IntersectionObserver
		);
	});
}

function requireObserver(observers: ObserverRecord[], index: number): ObserverRecord {
	const observer = observers[index];
	if (!observer) throw new Error(`expected IntersectionObserver ${index}`);
	return observer;
}

function setReady(openings: readonly Opening[]) {
	openingsBox.state = { status: "ready", openings };
}

function renderBrowse() {
	return renderWithProviders(<OpeningsBrowsePage />);
}

function cardLinks(container: HTMLElement): HTMLAnchorElement[] {
	return Array.from(container.querySelectorAll<HTMLAnchorElement>('a[href^="/learn/openings/"]'));
}

function cardHrefs(container: HTMLElement): string[] {
	return cardLinks(container).map((link) => link.getAttribute("href") ?? "");
}

function sectionHeadings(container: HTMLElement): string[] {
	return Array.from(container.querySelectorAll("section h3")).map(
		(heading) => heading.textContent ?? ""
	);
}

let observers: ObserverRecord[] = [];

beforeEach(() => {
	openingsBox.retry.mockClear();
	openingsBox.state = { status: "loading" };
	observers = stubIntersectionObserver();
});

afterEach(() => {
	vi.unstubAllGlobals();
});

describe("OpeningsBrowsePage", () => {
	it("shows the loading skeleton while the dataset loads", () => {
		// GIVEN the hook is still loading
		// WHEN the page renders
		const testSubject = renderBrowse();

		// THEN the page header is present and the skeleton replaces the filters
		expect(testSubject.getByRole("heading", { level: 1 })).toHaveTextContent("Openings");
		expect(testSubject.getByRole("link", { name: "Back to Learn" })).toHaveAttribute(
			"href",
			"/learn"
		);
		expect(testSubject.getByLabelText("Loading openings")).toBeInTheDocument();
		expect(testSubject.queryByLabelText("Search openings")).toBeNull();
		expect(testSubject.queryByRole("link", { name: /drill/i })).toBeNull();
		expect(cardLinks(testSubject.container)).toHaveLength(0);
		expect(observers).toHaveLength(0);
	});

	it("shows the error state and retries when asked", () => {
		// GIVEN the hook failed with a message
		openingsBox.state = { status: "error", message: ERROR_MESSAGE };

		// WHEN the page renders and the retry button is clicked
		const testSubject = renderBrowse();
		expect(testSubject.getByText("Openings did not load")).toBeInTheDocument();
		expect(testSubject.getByText(ERROR_MESSAGE)).toBeInTheDocument();
		fireEvent.click(testSubject.getByRole("button", { name: "Try again" }));

		// THEN the retry callback runs and no results UI is shown
		expect(openingsBox.retry).toHaveBeenCalledTimes(1);
		expect(testSubject.queryByLabelText("Search openings")).toBeNull();
		expect(testSubject.queryByRole("link", { name: /drill/i })).toBeNull();
	});

	it("groups openings by family in first-seen order and renders complete cards", () => {
		// GIVEN interleaved families with a repeated one
		setReady(SAMPLE_OPENINGS);

		// WHEN the page renders
		const testSubject = renderBrowse();

		// THEN families appear in first-seen order with their line counts
		expect(sectionHeadings(testSubject.container)).toEqual([
			"Sicilian Defense",
			"Italian Game",
			"French Defense"
		]);
		const sections = Array.from(testSubject.container.querySelectorAll("section"));
		expect(within(sections[0]!).getByText("2 lines")).toBeInTheDocument();
		expect(within(sections[1]!).getByText("1 line")).toBeInTheDocument();
		expect(within(sections[2]!).getByText("1 line")).toBeInTheDocument();

		// THEN the plural result summary is announced
		expect(testSubject.getByText("4 openings")).toBeInTheDocument();

		// THEN cards link to the opening detail route, grouped in family order
		expect(cardHrefs(testSubject.container)).toEqual([
			"/learn/openings/sicilian-najdorf",
			"/learn/openings/sicilian-dragon",
			"/learn/openings/italian-game",
			"/learn/openings/french-defense"
		]);

		// THEN the first card shows the ECO badge, volume name pill, move count, name and SAN
		const firstCard = cardLinks(testSubject.container)[0]!;
		expect(firstCard).toHaveClass("group");
		expect(within(firstCard).getByText(FIRST_CARD_ECO)).toBeInTheDocument();
		const volumePill = within(firstCard).getByText(ECO_VOLUME_LABELS.B);
		expect(volumePill.textContent).toBe(ECO_VOLUME_LABELS.B);
		expect(volumePill).toHaveClass("rounded-full");
		expect(within(firstCard).getByText("3 moves")).toBeInTheDocument();
		expect(within(firstCard).getByText("Sicilian Defense: Najdorf")).toBeInTheDocument();
		expect(within(firstCard).getByText("e4 c5 Nf3")).toBeInTheDocument();

		// THEN the card keeps its hover and zoom classes and previews the first move position
		const cardBody = firstCard.querySelector('[data-slot="card"]');
		expect(cardBody).toHaveClass("group-hover:border-primary/50");
		const preview = firstCard.querySelector<HTMLElement>('[data-testid="mini-board"]');
		expect(preview).toHaveAttribute("data-fen", firstMoveFen(SICILIAN_NAJDORF));
		expect(preview).toHaveClass(MINI_BOARD_HOVER_SCALE);
		expect(preview).toHaveClass(MINI_BOARD_FOCUS_SCALE);

		// THEN the browse page offers no drill entry point
		expect(testSubject.container.querySelector(`a[href="${DRILL_HREF}"]`)).toBeNull();
		expect(
			testSubject.getAllByRole("link").every((link) => link.getAttribute("href") !== DRILL_HREF)
		).toBe(true);
	});

	it("labels a one-move line and omits the volume pill for an unknown ECO", () => {
		// GIVEN an opening with a single move and an ECO outside the A-E volumes
		setReady([MYSTERY_LINE]);

		// WHEN the page renders
		const testSubject = renderBrowse();

		// THEN the singular result summary and line count are shown
		expect(testSubject.getByText("1 opening")).toBeInTheDocument();
		expect(sectionHeadings(testSubject.container)).toEqual(["Mystery Line"]);
		expect(testSubject.getByText("1 line")).toBeInTheDocument();

		// THEN the card shows the ECO badge and the singular move count without a volume pill
		const card = cardLinks(testSubject.container)[0]!;
		expect(within(card).getByText("Z99")).toBeInTheDocument();
		expect(within(card).getByText("1 move")).toBeInTheDocument();
		expect(card.querySelector("span.truncate")).toBeNull();
	});

	it("staggers card reveals in capped batches while header reveals keep their delays", () => {
		// GIVEN more cards than one reveal batch inside a single family
		setReady(
			Array.from({ length: REVEAL_CARD_COUNT }, (_, index) =>
				makeOpening({ id: `line-${index}`, name: `Openings: Line ${index}` })
			)
		);

		// WHEN the page renders
		const testSubject = renderBrowse();

		// THEN each card reveal delay follows the capped index rhythm
		const delays = cardLinks(testSubject.container).map((link) =>
			link.closest('[data-testid="reveal"]')?.getAttribute("data-delay")
		);
		expect(delays).toEqual(
			Array.from({ length: REVEAL_CARD_COUNT }, (_, index) =>
				String((index % CARD_REVEAL_BATCH) * CARD_REVEAL_STAGGER_MS)
			)
		);

		// THEN the intro reveal uses its own stagger delay and the back link has none
		const intro = testSubject.getByText(/Theory from the lichess/);
		expect(intro.closest('[data-testid="reveal"]')).toHaveAttribute(
			"data-delay",
			String(STAGGER[1])
		);
		const backLink = testSubject.getByRole("link", { name: "Back to Learn" });
		expect(backLink.closest('[data-testid="reveal"]')).toHaveAttribute("data-delay", "0");

		// THEN no extra observer is created once all results fit in one page
		expect(observers).toHaveLength(0);
		expect(testSubject.getByText("End of results")).toBeInTheDocument();
	});

	it("filters results case-insensitively by name and ECO and clears the filters", () => {
		// GIVEN a ready dataset
		setReady(SAMPLE_OPENINGS);
		const testSubject = renderBrowse();
		const input = testSubject.getByLabelText("Search openings");
		expect(input).toHaveAttribute("placeholder", SEARCH_PLACEHOLDER);

		// WHEN searching a family name in upper case
		fireEvent.change(input, { target: { value: SEARCH_TERM } });

		// THEN matching cards stay and the plural count updates
		expect(cardHrefs(testSubject.container)).toEqual([
			"/learn/openings/sicilian-najdorf",
			"/learn/openings/sicilian-dragon"
		]);
		expect(testSubject.getByText("2 openings")).toBeInTheDocument();
		expect(sectionHeadings(testSubject.container)).toEqual(["Sicilian Defense"]);

		// WHEN searching an ECO code in lower case
		fireEvent.change(input, { target: { value: ECO_SEARCH_TERM } });

		// THEN the matching opening is shown alone with the singular count
		expect(cardHrefs(testSubject.container)).toEqual(["/learn/openings/italian-game"]);
		expect(testSubject.getByText("1 opening")).toBeInTheDocument();

		// WHEN searching something that matches nothing
		fireEvent.change(input, { target: { value: EMPTY_SEARCH } });

		// THEN the empty state replaces the cards
		expect(testSubject.getByText("0 openings")).toBeInTheDocument();
		expect(testSubject.getByText(EMPTY_TITLE)).toBeInTheDocument();
		expect(testSubject.getByText(EMPTY_BODY)).toBeInTheDocument();
		expect(cardLinks(testSubject.container)).toHaveLength(0);

		// WHEN clearing the filters
		fireEvent.click(testSubject.getByRole("button", { name: "Clear filters" }));

		// THEN the search is emptied and every opening returns
		expect(input).toHaveValue("");
		expect(cardLinks(testSubject.container)).toHaveLength(SAMPLE_OPENINGS.length);
		expect(testSubject.getByText("4 openings")).toBeInTheDocument();
		expect(testSubject.queryByText(EMPTY_TITLE)).toBeNull();
	});

	it("filters by volume chips, combines with search and clears both", () => {
		// GIVEN a ready dataset
		setReady(SAMPLE_OPENINGS);
		const testSubject = renderBrowse();
		const fieldset = testSubject.container.querySelector("fieldset");
		if (!fieldset) throw new Error("volume chips fieldset not found");
		const chips = within(fieldset).getAllByRole("button");

		// THEN the chips list All plus every volume name without bare letters
		const expectedLabels = ["All", ...ECO_VOLUMES.map((entry) => ECO_VOLUME_LABELS[entry])];
		expect(chips.map((chip) => chip.textContent)).toEqual(expectedLabels);
		expect(chips[0]).toHaveAttribute("aria-pressed", "true");
		for (const chip of chips.slice(1)) expect(chip).toHaveAttribute("aria-pressed", "false");
		expect(within(fieldset).getByText("ECO volume")).toBeInTheDocument();

		// WHEN selecting the Open games volume
		fireEvent.click(testSubject.getByRole("button", { name: ECO_VOLUME_LABELS.C }));

		// THEN only volume C openings remain and the chip states update
		expect(testSubject.getByRole("button", { name: ECO_VOLUME_LABELS.C })).toHaveAttribute(
			"aria-pressed",
			"true"
		);
		expect(testSubject.getByRole("button", { name: "All" })).toHaveAttribute(
			"aria-pressed",
			"false"
		);
		expect(cardHrefs(testSubject.container)).toEqual([
			"/learn/openings/italian-game",
			"/learn/openings/french-defense"
		]);
		expect(testSubject.getByText("2 openings")).toBeInTheDocument();

		// WHEN combining the volume with a search
		fireEvent.change(testSubject.getByLabelText("Search openings"), {
			target: { value: "italian" }
		});

		// THEN both filters apply together
		expect(cardHrefs(testSubject.container)).toEqual(["/learn/openings/italian-game"]);
		expect(testSubject.getByText("1 opening")).toBeInTheDocument();

		// WHEN the combined filters match nothing and Clear filters is clicked
		fireEvent.change(testSubject.getByLabelText("Search openings"), {
			target: { value: EMPTY_SEARCH }
		});
		fireEvent.click(testSubject.getByRole("button", { name: "Clear filters" }));

		// THEN both the query and the volume reset
		expect(testSubject.getByLabelText("Search openings")).toHaveValue("");
		expect(testSubject.getByRole("button", { name: "All" })).toHaveAttribute(
			"aria-pressed",
			"true"
		);
		expect(testSubject.getByRole("button", { name: ECO_VOLUME_LABELS.C })).toHaveAttribute(
			"aria-pressed",
			"false"
		);
		expect(cardLinks(testSubject.container)).toHaveLength(SAMPLE_OPENINGS.length);

		// WHEN selecting another volume and then returning to All
		fireEvent.click(testSubject.getByRole("button", { name: ECO_VOLUME_LABELS.B }));
		expect(cardHrefs(testSubject.container)).toEqual([
			"/learn/openings/sicilian-najdorf",
			"/learn/openings/sicilian-dragon"
		]);
		expect(testSubject.getByText("2 openings")).toBeInTheDocument();
		fireEvent.click(testSubject.getByRole("button", { name: "All" }));
		expect(cardLinks(testSubject.container)).toHaveLength(SAMPLE_OPENINGS.length);
		expect(testSubject.getByText("4 openings")).toBeInTheDocument();
	});

	it("observes the sentinel and appends the next batch until the end of results", () => {
		// GIVEN more openings than one page
		setReady(manyOpenings(LARGE_COUNT, numberedNames));

		// WHEN the page renders
		const testSubject = renderBrowse();

		// THEN the first page, summary and loading row are shown
		expect(cardLinks(testSubject.container)).toHaveLength(PAGE_SIZE);
		expect(testSubject.getByText(`${LARGE_COUNT} openings`)).toBeInTheDocument();
		const loadingRow = testSubject.getByText("Loading more openings...");
		expect(testSubject.queryByText("End of results")).toBeNull();
		expect(observers).toHaveLength(1);

		// THEN the observer watches the sentinel with the load margin
		const observer = requireObserver(observers, 0);
		expect(observer.options?.rootMargin).toBe(LOAD_MARGIN);
		expect(observer.observe).toHaveBeenCalledWith(loadingRow);

		// WHEN the sentinel reports a non-intersecting entry
		fireIntersection(observer, false);

		// THEN nothing changes
		expect(cardLinks(testSubject.container)).toHaveLength(PAGE_SIZE);
		expect(observer.disconnect).not.toHaveBeenCalled();

		// WHEN the sentinel intersects
		fireIntersection(observer, true);

		// THEN the remaining openings append and the footer switches to the end state
		expect(cardLinks(testSubject.container)).toHaveLength(LARGE_COUNT);
		expect(testSubject.getByText("End of results")).toBeInTheDocument();
		expect(testSubject.queryByText("Loading more openings...")).toBeNull();
		expect(observer.disconnect).toHaveBeenCalledTimes(1);
		expect(observers).toHaveLength(1);
	});

	it("re-observes when the result set shrinks and caps the batch at the result count", () => {
		// GIVEN half the openings match one query and the rest match another
		const openings = manyOpenings(HUGE_COUNT, (index) => {
			const label = index < KEEP_COUNT ? "Keep" : "Drop";
			return `Openings: ${label} ${String(index + 1).padStart(2, "0")}`;
		});
		setReady(openings);
		const testSubject = renderBrowse();
		const firstObserver = requireObserver(observers, 0);

		// WHEN the query narrows the results while the visible count stays at one page
		fireEvent.change(testSubject.getByLabelText("Search openings"), {
			target: { value: KEEP_QUERY }
		});

		// THEN the old observer is replaced for the shorter result set
		expect(testSubject.getByText(`${KEEP_COUNT} openings`)).toBeInTheDocument();
		expect(cardLinks(testSubject.container)).toHaveLength(PAGE_SIZE);
		expect(firstObserver.disconnect).toHaveBeenCalledTimes(1);
		expect(observers).toHaveLength(2);
		const secondObserver = requireObserver(observers, 1);
		expect(secondObserver.observe).toHaveBeenCalledWith(
			testSubject.getByText("Loading more openings...")
		);

		// WHEN the new sentinel intersects
		fireIntersection(secondObserver, true);

		// THEN exactly the filtered count renders and the list ends
		expect(cardLinks(testSubject.container)).toHaveLength(KEEP_COUNT);
		expect(testSubject.getByText("End of results")).toBeInTheDocument();
	});

	it("resets the visible count on search and volume changes and disconnects on unmount", () => {
		// GIVEN eighty openings with one page shown
		setReady(manyOpenings(HUGE_COUNT, numberedNames));
		const testSubject = renderBrowse();
		const firstObserver = requireObserver(observers, 0);

		// WHEN the first sentinel intersects
		fireIntersection(firstObserver, true);

		// THEN two pages are visible and a fresh observer watches the new sentinel
		expect(cardLinks(testSubject.container)).toHaveLength(72);
		expect(observers).toHaveLength(2);

		// WHEN the search changes while the query still matches every opening
		fireEvent.change(testSubject.getByLabelText("Search openings"), {
			target: { value: MATCH_ALL_QUERY }
		});

		// THEN the visible count resets to one page and the observer restarts
		expect(cardLinks(testSubject.container)).toHaveLength(PAGE_SIZE);
		expect(requireObserver(observers, 1).disconnect).toHaveBeenCalledTimes(1);
		expect(observers).toHaveLength(3);

		// WHEN the next batch loads and a volume chip is clicked
		fireIntersection(requireObserver(observers, 2), true);
		expect(cardLinks(testSubject.container)).toHaveLength(72);
		fireEvent.click(testSubject.getByRole("button", { name: ECO_VOLUME_LABELS.C }));

		// THEN the volume change resets the visible count too
		expect(cardLinks(testSubject.container)).toHaveLength(PAGE_SIZE);
		expect(requireObserver(observers, 3).disconnect).toHaveBeenCalledTimes(1);
		expect(observers).toHaveLength(5);

		// WHEN the page unmounts
		const activeObserver = requireObserver(observers, 4);
		testSubject.unmount();

		// THEN the active observer is disconnected
		expect(activeObserver.disconnect).toHaveBeenCalledTimes(1);
	});

	it("shows every opening at once when IntersectionObserver is unavailable", () => {
		// GIVEN no IntersectionObserver and more openings than one page
		vi.stubGlobal("IntersectionObserver", undefined);
		setReady(manyOpenings(LARGE_COUNT, numberedNames));

		// WHEN the page renders and the filters change
		const testSubject = renderBrowse();
		fireEvent.change(testSubject.getByLabelText("Search openings"), {
			target: { value: MATCH_ALL_QUERY }
		});
		fireEvent.click(testSubject.getByRole("button", { name: ECO_VOLUME_LABELS.C }));

		// THEN every result renders immediately with the end footer and no loading row
		expect(cardLinks(testSubject.container)).toHaveLength(LARGE_COUNT);
		expect(testSubject.getByText("End of results")).toBeInTheDocument();
		expect(testSubject.queryByText("Loading more openings...")).toBeNull();
		expect(observers).toHaveLength(0);
	});
});
