import { act, waitFor } from "@testing-library/react";
import { HttpResponse, http } from "msw";
import { describe, beforeEach, expect, it, vi } from "vite-plus/test";
import { readCachedStars } from "@/lib/github";
import { renderWithProviders } from "@/test/render";
import { server } from "@/test/server";
import { GitHubStars } from "./github-stars";

const API_URL = "https://api.github.com/repos/Mxo01/blunderful";
const REPO_URL = "https://github.com/Mxo01/blunderful";
const CACHE_KEY = "blunderful:v1:github:stars:Mxo01/blunderful";

const NO_STARS = 0;
const STARS = 1234;
const FORMATTED_STARS = "1,234";
const NO_STARS_NAME = "Star on GitHub, 0 stars";
// The accessible name carries the raw integer on purpose: a thousands separator
// reads as a comma. Only the visible slot is formatted.
const STARS_NAME = `Star on GitHub, ${String(STARS)} stars`;
const LINK_NAME = "Star on GitHub";

const COUNT_SELECTOR = ".tabular-nums";
const DIVIDER_SELECTOR = ".w-px";
const STAR_SELECTOR = ".fill-warning";

const PILL_CLASSES = ["w-[184px]", "justify-between"] as const;
const DIVIDER_CLASSES = ["w-px", "h-4"] as const;
const STAR_CLASSES = ["fill-warning", "text-warning"] as const;

const SETTLE_MS = 20;

interface Deferred<T> {
	promise: Promise<T>;
	resolve: (value: T) => void;
}

function deferred<T>(): Deferred<T> {
	let resolve!: (value: T) => void;
	const promise = new Promise<T>((next) => {
		resolve = next;
	});
	return { promise, resolve };
}

function element<T extends Element>(container: HTMLElement, selector: string): T {
	const found = container.querySelector<T>(selector);
	if (!found) throw new Error(`Missing ${selector} in the pill.`);
	return found;
}

// happy-dom preflights every cross-origin request, GitHub included.
const CORS_HEADERS = {
	"Access-Control-Allow-Origin": "*",
	"Access-Control-Allow-Methods": "GET"
};

function preflight() {
	return http.options(
		API_URL,
		() => new HttpResponse(null, { status: 204, headers: CORS_HEADERS })
	);
}

function githubSays(stars: number) {
	return [preflight(), http.get(API_URL, () => HttpResponse.json({ stargazers_count: stars }))];
}

async function settle() {
	await act(async () => {
		await new Promise((resolve) => setTimeout(resolve, SETTLE_MS));
	});
}

describe("GitHubStars", () => {
	beforeEach(() => {
		server.use(...githubSays(STARS));
	});

	it("shows the bare label until the count arrives", async () => {
		// GIVEN GitHub still has to answer
		const gate = deferred<Response>();
		server.use(
			preflight(),
			http.get(API_URL, () => gate.promise)
		);
		const testSubject = renderWithProviders(<GitHubStars />);

		// WHEN the pill is read before the reply lands
		// THEN the name has no number and the count slot is empty
		const anchor = testSubject.getByRole("link", { name: LINK_NAME });
		expect(element<HTMLElement>(testSubject.container, COUNT_SELECTOR).textContent).toBe("");

		// WHEN the reply lands
		await act(async () => {
			gate.resolve(HttpResponse.json({ stargazers_count: STARS }));
		});

		// THEN the same anchor carries the count
		expect(anchor).toHaveAccessibleName(STARS_NAME);
	});

	it.each<[number, string, string]>([
		[NO_STARS, String(NO_STARS), NO_STARS_NAME],
		[STARS, FORMATTED_STARS, STARS_NAME]
	])("formats %i stars and names the link", async (stars, formatted, name) => {
		// GIVEN the API reports a star count
		server.use(...githubSays(stars));
		const testSubject = renderWithProviders(<GitHubStars />);

		// WHEN the reply lands
		const anchor = await testSubject.findByRole("link", { name });

		// THEN the visible slot holds the formatted number
		expect(element<HTMLElement>(testSubject.container, COUNT_SELECTOR).textContent).toBe(formatted);
		expect(anchor).toHaveAccessibleName(name);
	});

	it("serves a cached count without a request", async () => {
		// GIVEN a fresh entry in the local cache
		localStorage.setItem(CACHE_KEY, JSON.stringify({ fetchedAt: Date.now(), stars: STARS }));
		let calls = 0;
		server.use(
			http.options(API_URL, () => {
				calls += 1;
				return new HttpResponse(null, { status: 204, headers: CORS_HEADERS });
			}),
			http.get(API_URL, () => {
				calls += 1;
				return HttpResponse.json({ stargazers_count: NO_STARS });
			})
		);

		// WHEN the pill mounts
		const testSubject = renderWithProviders(<GitHubStars />);

		// THEN the count is there on the first paint and GitHub is never asked
		const anchor = testSubject.getByRole("link", { name: STARS_NAME });
		expect(element<HTMLElement>(testSubject.container, COUNT_SELECTOR).textContent).toBe(
			FORMATTED_STARS
		);
		await settle();
		expect(calls).toBe(0);
		expect(anchor).toHaveAccessibleName(STARS_NAME);
	});

	it.each<[string, () => Promise<Response>]>([
		["rate limits us", async () => new Response(null, { status: 403 })],
		[
			"drops the connection",
			async () => {
				throw new TypeError("Network error");
			}
		],
		[
			"sends a payload without a count",
			async () => new Response(JSON.stringify({ message: "odd" }))
		]
	])("falls back to the bare label when GitHub %s", async (_case, reply) => {
		// GIVEN a failing transport: happy-dom logs every failed request to stderr
		// through a console reference no spy can reach, so the failure is injected
		// at the fetch boundary instead
		vi.spyOn(globalThis, "fetch").mockImplementation(reply);
		const testSubject = renderWithProviders(<GitHubStars />);

		// WHEN the failure lands
		await settle();

		// THEN the pill loses the count and shows no error
		expect(testSubject.getByRole("link", { name: LINK_NAME })).toBeInTheDocument();
		expect(element<HTMLElement>(testSubject.container, COUNT_SELECTOR).textContent).toBe("");
		expect(testSubject.queryByRole("alert")).toBeNull();
	});

	it("aborts on unmount without updating state", async () => {
		// GIVEN a request that never answers: a stubbed fetch keeps the half-open
		// socket out of happy-dom, which would print its ECONNRESET on teardown
		const pending = new Promise<Response>(() => {});
		let signal: AbortSignal | undefined;
		vi.spyOn(globalThis, "fetch").mockImplementation((_input, init) => {
			signal = init?.signal ?? undefined;
			return pending;
		});
		const consoleError = vi.spyOn(console, "error").mockImplementation(() => {});
		const testSubject = renderWithProviders(<GitHubStars />);
		await waitFor(() => expect(signal).toBeDefined());

		// WHEN the pill goes away mid-request
		testSubject.unmount();
		await settle();

		// THEN the request was aborted and nothing was updated or warned about
		expect(signal?.aborted).toBe(true);
		expect(consoleError).not.toHaveBeenCalled();
	});

	it("ignores a count that resolves after the abort", async () => {
		// GIVEN a transport that still answers once the caller aborted: msw would
		// reject the fetch on abort, so only a stub can reach the second guard
		const gate = deferred<Response>();
		let signal: AbortSignal | undefined;
		const requested: string[] = [];
		const fetchSpy = vi.spyOn(globalThis, "fetch").mockImplementation((input, init) => {
			requested.push(input instanceof Request ? input.url : String(input));
			signal = init?.signal ?? undefined;
			signal?.addEventListener("abort", () =>
				gate.resolve(new Response(JSON.stringify({ stargazers_count: STARS })))
			);
			return gate.promise;
		});
		const consoleError = vi.spyOn(console, "error").mockImplementation(() => {});
		const testSubject = renderWithProviders(<GitHubStars />);
		await waitFor(() => expect(signal).toBeDefined());

		// WHEN the pill goes away and the reply lands anyway
		testSubject.unmount();
		await waitFor(() => expect(readCachedStars()).toBe(STARS));

		// THEN the count was fetched and cached, and React was never asked to update
		expect(fetchSpy).toHaveBeenCalledTimes(1);
		expect(requested).toEqual([API_URL]);
		expect(signal?.aborted).toBe(true);
		expect(consoleError).not.toHaveBeenCalled();
	});

	it("links to the repository as a fixed-width pill", async () => {
		// GIVEN the rendered pill
		const testSubject = renderWithProviders(<GitHubStars />);
		await testSubject.findByRole("link", { name: STARS_NAME });

		// WHEN the anchor is inspected
		const anchor = testSubject.getByRole("link", { name: STARS_NAME });

		// THEN it opens the repo in a new tab and keeps the fixed box
		expect(anchor).toHaveAttribute("href", REPO_URL);
		expect(anchor).toHaveAttribute("target", "_blank");
		expect(anchor).toHaveAttribute("rel", "noreferrer noopener");
		expect(anchor).toHaveClass(...PILL_CLASSES);
	});

	it("separates the label from the count with a hidden hairline", async () => {
		// GIVEN the rendered pill
		const testSubject = renderWithProviders(<GitHubStars />);
		await testSubject.findByRole("link", { name: STARS_NAME });

		// WHEN the divider is inspected
		const divider = element<HTMLElement>(testSubject.container, DIVIDER_SELECTOR);

		// THEN it is one pixel wide, sixteen tall and hidden from assistive tech
		expect(divider).toHaveAttribute("aria-hidden", "true");
		expect(divider).toHaveClass(...DIVIDER_CLASSES);
	});

	it("paints a gold star after the count", async () => {
		// GIVEN the rendered pill
		const testSubject = renderWithProviders(<GitHubStars />);
		await testSubject.findByRole("link", { name: STARS_NAME });

		// WHEN the count and the star are located
		const count = element<HTMLElement>(testSubject.container, COUNT_SELECTOR);
		const star = element<SVGSVGElement>(testSubject.container, STAR_SELECTOR);

		// THEN the star is gold and follows the number
		expect(star).toHaveClass(...STAR_CLASSES);
		expect(count.nextElementSibling).toBe(star);
	});
});
