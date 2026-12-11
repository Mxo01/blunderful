import { act, fireEvent, within } from "@testing-library/react";
import userEvent, { type UserEvent } from "@testing-library/user-event";
import { HttpResponse, http } from "msw";
import { afterEach, beforeEach, describe, expect, it, vi } from "vite-plus/test";
import { GITHUB_REPO, GITHUB_REPO_URL } from "@/lib/github";
import { renderWithProviders } from "@/test/render";
import { server } from "@/test/server";
import { ClosingCta } from "./closing-cta";

const STARS_URL = `https://api.github.com/repos/${GITHUB_REPO}`;
const CACHED_STARS = 0;

const STAR_LABEL = "Star on GitHub";
const BUG_LABEL = "Report a bug";
const SHARE_LABEL = "Share";
const COPIED_LABEL = "Copied";
const COPY_LINK_LABEL = "Copy link";
const REDDIT_LABEL = "Share on Reddit";
const X_LABEL = "Share on X";
const COFFEE_LABEL = "Buy me a coffee";
const DONATE_LABEL = "Donate to Lichess";

const ANNOUNCEMENT = "Link copied to the clipboard";
const COPIED_RESET_MS = 2000;

const LICHESS_DONATE_URL = "https://lichess.org/donate";
const COFFEE_URL = "https://buymeacoffee.com/mxo01";
const ISSUE_URL = `${GITHUB_REPO_URL}/issues/new`;

const SHARE_TEXT =
	"Blunderful reads your public chess.com games and sends every one to a free Lichess analysis board.";
const REDDIT_TITLE = "Blunderful: your chess.com games, one click to a free Lichess analysis board";

// Derived from the same window the component reads, so the expected links never
// pin a browser-specific origin.
const PAGE_URL = window.location.href;
const X_SHARE_URL = `https://x.com/intent/post?url=${encodeURIComponent(PAGE_URL)}&text=${encodeURIComponent(SHARE_TEXT)}`;
const REDDIT_SHARE_URL = `https://www.reddit.com/submit?url=${encodeURIComponent(PAGE_URL)}&title=${encodeURIComponent(REDDIT_TITLE)}`;

const TARGET = "_blank";
const REL = "noreferrer noopener";

const ORIGINAL_CLIPBOARD = Object.getOwnPropertyDescriptor(navigator, "clipboard");

// userEvent and Testing Library drain their own real timers, so the clock is
// still fake but allowed to tick; the reset itself is advanced explicitly.
const FAKE_TIMERS = { shouldAdvanceTime: true } as const;
const USER = { advanceTimers: vi.advanceTimersByTime };

function stubClipboard(clipboard: unknown) {
	Object.defineProperty(navigator, "clipboard", { value: clipboard, configurable: true });
}

function parentOf(element: Element) {
	const parent = element.parentElement;
	if (!parent) throw new Error("element has no parent");
	return parent;
}

function iconOf(element: Element) {
	const icon = element.querySelector("svg");
	if (!icon) throw new Error("element has no icon");
	return icon;
}

function pathOf(icon: Element) {
	const path = icon.querySelector("path");
	if (!path) throw new Error("icon has no path");
	return path.getAttribute("d");
}

function renderCta() {
	return renderWithProviders(<ClosingCta />);
}

async function openMenu(user: UserEvent, testSubject: ReturnType<typeof renderCta>, name: string) {
	await user.click(testSubject.getByRole("button", { name }));
	return testSubject.getByRole("menu");
}

/** Lets the clipboard promise continuation land inside act. */
async function settle() {
	await act(async () => {
		await Promise.resolve();
	});
}

// happy-dom preflights every cross-origin request, GitHub included.
const CORS_HEADERS = {
	"Access-Control-Allow-Origin": "*",
	"Access-Control-Allow-Methods": "GET"
};

function preflight() {
	return http.options(
		STARS_URL,
		() => new HttpResponse(null, { status: 204, headers: CORS_HEADERS })
	);
}

beforeEach(() => {
	server.use(
		preflight(),
		http.get(STARS_URL, () => HttpResponse.json({ stargazers_count: CACHED_STARS }))
	);
});

afterEach(() => {
	if (ORIGINAL_CLIPBOARD) Object.defineProperty(navigator, "clipboard", ORIGINAL_CLIPBOARD);
	else Reflect.deleteProperty(navigator, "clipboard");
});

describe("ClosingCta", () => {
	it("says what Blunderful does and who does the analysis, without an anchor", () => {
		// GIVEN the closing block
		const testSubject = renderCta();

		// WHEN the paragraph is read
		const paragraph = testSubject.getByText(/only the middleman/);

		// THEN it names the middleman, the move to Lichess and the licence
		expect(paragraph.tagName).toBe("P");
		expect(paragraph).toHaveTextContent(/only the middleman/);
		expect(paragraph).toHaveTextContent(/from chess\.com to Lichess/);
		expect(paragraph).toHaveTextContent(/MIT licence/);
		expect(paragraph).toHaveTextContent(/open source/);

		// THEN it carries no link or button of its own
		expect(paragraph.querySelector("a, button")).toBeNull();
	});

	it("rows the star, the bug report and the share trigger in order", () => {
		// GIVEN the closing block
		const testSubject = renderCta();

		// WHEN the primary row is read
		const star = testSubject.getByRole("link", { name: new RegExp(STAR_LABEL) });
		const report = testSubject.getByRole("link", { name: BUG_LABEL });
		const share = testSubject.getByRole("button", { name: SHARE_LABEL });
		const row = parentOf(star);

		// THEN the three controls sit in the row, in that order
		expect(Array.from(row.children)).toEqual([star, report, share]);
		expect(share).toHaveAccessibleName(SHARE_LABEL);

		// THEN the report opens a new issue in a new tab
		expect(report).toHaveAttribute("href", ISSUE_URL);
		expect(report).toHaveAttribute("target", TARGET);
		expect(report).toHaveAttribute("rel", REL);

		// THEN the secondary actions stay out of the row
		expect(within(row).queryByRole("link", { name: COFFEE_LABEL })).toBeNull();
		expect(within(row).queryByRole("link", { name: DONATE_LABEL })).toBeNull();
	});

	it("keeps the coffee gold and the Lichess donation inverted below the row", () => {
		// GIVEN the closing block
		const testSubject = renderCta();

		// WHEN the line below the row is read
		const coffee = testSubject.getByRole("link", { name: COFFEE_LABEL });
		const donate = testSubject.getByRole("link", { name: DONATE_LABEL });

		// THEN the coffee is a gold anchor with its lucide cup
		expect(coffee).toHaveAttribute("href", COFFEE_URL);
		expect(coffee).toHaveAttribute("target", TARGET);
		expect(coffee).toHaveAttribute("rel", REL);
		expect(coffee).toHaveClass("bg-warning", "text-on-warning", "focus-ring");
		expect(iconOf(coffee)).toHaveClass("lucide-coffee", "size-4");

		// THEN the donation is a default-variant button that marks Lichess in SVG
		expect(donate).toHaveAttribute("href", LICHESS_DONATE_URL);
		expect(donate).toHaveAttribute("target", TARGET);
		expect(donate).toHaveAttribute("rel", REL);
		expect(donate).toHaveClass("bg-primary", "text-primary-foreground");
		expect(donate.querySelector("img")).toBeNull();
		expect(pathOf(iconOf(donate))).toBeDefined();
		expect(donate.querySelector("svg path")).toHaveAttribute("vector-effect", "non-scaling-stroke");

		// THEN the row sits above them
		const row = parentOf(testSubject.getByRole("button", { name: SHARE_LABEL }));
		expect(row.compareDocumentPosition(parentOf(coffee))).toBe(Node.DOCUMENT_POSITION_FOLLOWING);
	});

	it("opens the share menu with the three glyph items in order", async () => {
		// GIVEN the closing block
		const user = userEvent.setup();
		const testSubject = renderCta();

		// WHEN the share trigger opens the menu
		const menu = await openMenu(user, testSubject, SHARE_LABEL);
		const items = within(menu).getAllByRole("menuitem");

		// THEN the three actions are listed in order and labelled
		expect(items.map((item) => item.textContent?.trim())).toEqual([
			COPY_LINK_LABEL,
			REDDIT_LABEL,
			X_LABEL
		]);

		// THEN copy is an action, not a link, with a lucide glyph
		expect(items[0]).not.toHaveAttribute("href");
		expect(iconOf(items[0] as HTMLElement)).toHaveClass("lucide-copy", "size-3.5");

		// THEN Reddit and X are anchors with their own marks and a new tab
		const reddit = items[1] as HTMLElement;
		const x = items[2] as HTMLElement;
		expect(reddit).toHaveAttribute("href", REDDIT_SHARE_URL);
		expect(reddit).toHaveAttribute("target", TARGET);
		expect(reddit).toHaveAttribute("rel", REL);
		expect(x).toHaveAttribute("href", X_SHARE_URL);
		expect(x).toHaveAttribute("target", TARGET);
		expect(x).toHaveAttribute("rel", REL);
		expect(iconOf(reddit)).not.toHaveClass("lucide-copy");
		expect(pathOf(iconOf(reddit))).not.toBe(pathOf(iconOf(x)));
	});

	it("copies the page URL, announces it and reverts after the reset delay", async () => {
		// GIVEN a working clipboard and the closing block under fake timers
		vi.useFakeTimers(FAKE_TIMERS);
		const user = userEvent.setup(USER);
		const writeText = vi.fn<(text: string) => Promise<void>>();
		writeText.mockResolvedValue(undefined);
		stubClipboard({ writeText });
		const testSubject = renderCta();
		const trigger = testSubject.getByRole("button", { name: SHARE_LABEL });

		// WHEN the visitor picks Copy link
		const menu = await openMenu(user, testSubject, SHARE_LABEL);
		await user.click(within(menu).getByRole("menuitem", { name: COPY_LINK_LABEL }));
		await settle();

		// THEN the page URL reaches the clipboard, the menu closes and focus returns
		expect(writeText).toHaveBeenCalledWith(PAGE_URL);
		expect(testSubject.queryByRole("menu")).toBeNull();
		expect(trigger).toHaveFocus();

		// THEN the trigger confirms with a check and the live region announces it
		expect(testSubject.getByRole("button", { name: COPIED_LABEL })).toBe(trigger);
		expect(trigger).toHaveAccessibleName(COPIED_LABEL);
		expect(iconOf(trigger)).toHaveClass("lucide-check");
		expect(testSubject.getByText(ANNOUNCEMENT)).toBeInTheDocument();

		// WHEN the menu is reopened while copied
		const reopened = await openMenu(user, testSubject, COPIED_LABEL);

		// THEN the copy item confirms too
		const copiedItem = within(reopened).getByRole("menuitem", { name: COPY_LINK_LABEL });
		expect(iconOf(copiedItem)).toHaveClass("lucide-check");
		expect(iconOf(copiedItem)).not.toHaveClass("lucide-copy");
		await user.keyboard("{Escape}");

		// WHEN the reset delay passes
		act(() => {
			vi.advanceTimersByTime(COPIED_RESET_MS);
		});

		// THEN the trigger is back to Share and the announcement is gone
		expect(testSubject.getByRole("button", { name: SHARE_LABEL })).toBe(trigger);
		expect(trigger).toHaveAccessibleName(SHARE_LABEL);
		expect(iconOf(trigger)).toHaveClass("lucide-share-2");
		expect(testSubject.queryByText(ANNOUNCEMENT)).toBeNull();
	});

	it("clears the pending reset when unmounted", async () => {
		// GIVEN a copied link whose reset timer has been scheduled
		vi.useFakeTimers(FAKE_TIMERS);
		const user = userEvent.setup(USER);
		const setTimeoutSpy = vi.spyOn(window, "setTimeout");
		stubClipboard({ writeText: () => Promise.resolve() });
		const testSubject = renderCta();
		const menu = await openMenu(user, testSubject, SHARE_LABEL);
		await user.click(within(menu).getByRole("menuitem", { name: COPY_LINK_LABEL }));
		await settle();

		const resetIndex = setTimeoutSpy.mock.calls.findIndex(([, delay]) => delay === COPIED_RESET_MS);
		const resetTimer = setTimeoutSpy.mock.results[resetIndex]?.value;
		expect(resetTimer).toBeDefined();

		// WHEN the block unmounts
		const clearTimeoutSpy = vi.spyOn(window, "clearTimeout");
		testSubject.unmount();

		// THEN its reset timer is cleared, not left to fire
		expect(clearTimeoutSpy).toHaveBeenCalledWith(resetTimer);
		act(() => {
			vi.advanceTimersByTime(COPIED_RESET_MS);
		});
	});

	it.each([
		["the clipboard is unavailable", () => undefined],
		[
			"the write is denied",
			() => ({ writeText: () => Promise.reject(new Error("clipboard denied")) })
		]
	])("stays quiet and keeps Share when %s", async (_case, makeClipboard) => {
		// GIVEN a clipboard that cannot accept the write
		const user = userEvent.setup();
		stubClipboard(makeClipboard());
		const testSubject = renderCta();
		const trigger = testSubject.getByRole("button", { name: SHARE_LABEL });

		// WHEN the visitor picks Copy link
		const menu = await openMenu(user, testSubject, SHARE_LABEL);
		await user.click(within(menu).getByRole("menuitem", { name: COPY_LINK_LABEL }));
		await settle();

		// THEN no error surfaces, the menu closes and nothing is announced
		expect(testSubject.queryByRole("menu")).toBeNull();
		expect(trigger).toHaveAccessibleName(SHARE_LABEL);
		expect(iconOf(trigger)).toHaveClass("lucide-share-2");
		expect(testSubject.queryByText(ANNOUNCEMENT)).toBeNull();
	});

	it("closes the menu on Escape and returns focus to the trigger", async () => {
		// GIVEN an open share menu
		const user = userEvent.setup();
		const testSubject = renderCta();
		const trigger = testSubject.getByRole("button", { name: SHARE_LABEL });
		await openMenu(user, testSubject, SHARE_LABEL);

		// WHEN the visitor presses Escape
		await user.keyboard("{Escape}");

		// THEN the menu is gone and the trigger holds focus again
		expect(testSubject.queryByRole("menu")).toBeNull();
		expect(trigger).toHaveFocus();
	});

	it("closes the menu on an outside click without pulling focus back", async () => {
		// GIVEN an open share menu
		const user = userEvent.setup();
		const testSubject = renderCta();
		const trigger = testSubject.getByRole("button", { name: SHARE_LABEL });
		await openMenu(user, testSubject, SHARE_LABEL);

		// WHEN the visitor points outside, where Radix marks the body pointer-events-none
		fireEvent.pointerDown(document.body);

		// THEN the menu is gone and focus stays where the visitor pointed
		expect(testSubject.queryByRole("menu")).toBeNull();
		expect(trigger).not.toHaveFocus();
	});
});
