import userEvent from "@testing-library/user-event";
import { HttpResponse, http } from "msw";
import { beforeEach, describe, expect, it } from "vite-plus/test";
import { renderWithProviders } from "@/test/render";
import { server } from "@/test/server";
import { LandingPage } from "./page";

const CURRENT_YEAR = new Date().getFullYear();
const API_URL = "https://api.github.com/repos/Mxo01/blunderful";
const NO_STARS = 0;
const CORS_HEADERS = {
	"Access-Control-Allow-Origin": "*",
	"Access-Control-Allow-Methods": "GET"
};

const SECTION_HEADINGS = ["What you get", "How it works", "Learn", "What it does not do"];
const LEARN_CARD_TITLES = [
	"Basics and Strategies",
	"The daily puzzle",
	"Openings",
	"Meet the pieces"
];
const LEARN_LINKS = [
	{ name: "Start learning", href: "/learn" },
	{ name: "Browse openings", href: "/learn/openings" },
	{ name: "Meet the pieces", href: "/learn/pieces" }
] as const;
const DAILY_PUZZLE_EXCERPT = /A fresh Lichess puzzle every day/;
const OPENINGS_EXCERPT = /Browse the openings by ECO volume/;
const NO_TRACKING_BODY =
	"No analytics, no cookies, no third-party scripts, no adverts. The only requests are the ones to chess.com, the star count from the public GitHub API, the daily puzzle from lichess.org/api/puzzle/daily when you open Learn, and the click you make to Lichess.";

describe("LandingPage", () => {
	beforeEach(() => {
		// The closing CTA asks GitHub for the star count: answer it so the page
		// renders without an unhandled request.
		server.use(
			http.options(API_URL, () => new HttpResponse(null, { status: 204, headers: CORS_HEADERS })),
			http.get(API_URL, () => HttpResponse.json({ stargazers_count: NO_STARS }))
		);
	});

	it("renders every section once", () => {
		// GIVEN the landing page
		const testSubject = renderWithProviders(<LandingPage />);

		// WHEN it is read top to bottom
		// THEN the hero, preview and all four explanation sections are present once
		expect(testSubject.getByRole("heading", { level: 1 })).toHaveTextContent(/You lost again/);
		expect(testSubject.getByText(/look at where/)).toBeInTheDocument();
		expect(testSubject.getByText("The Immortal Game")).toBeInTheDocument();
		expect(testSubject.getByText(/ply 0 \/ \d+/)).toBeInTheDocument();

		expect(testSubject.getAllByRole("heading", { level: 2 })).toHaveLength(4);
		for (const heading of SECTION_HEADINGS) {
			expect(testSubject.getByRole("heading", { level: 2, name: heading })).toBeInTheDocument();
		}

		// THEN the Learn section lists its four topics and links to the lesson routes
		for (const card of LEARN_CARD_TITLES) {
			expect(testSubject.getByRole("heading", { level: 3, name: card })).toBeInTheDocument();
		}
		expect(testSubject.getByText(DAILY_PUZZLE_EXCERPT)).toBeInTheDocument();
		expect(testSubject.getByText(OPENINGS_EXCERPT)).toBeInTheDocument();
		for (const link of LEARN_LINKS) {
			expect(testSubject.getByRole("link", { name: link.name })).toHaveAttribute("href", link.href);
		}

		// THEN the hero promises are listed
		for (const promise of ["No account", "Free forever", "Nothing leaves your browser"]) {
			expect(testSubject.getByText(promise)).toBeInTheDocument();
		}

		// THEN the three benefits are explained
		for (const card of ["All of it, in order", "The numbers", "One click to Lichess"]) {
			expect(testSubject.getByRole("heading", { level: 3, name: card })).toBeInTheDocument();
		}

		// THEN the three steps and the three refusals are listed
		for (const step of [
			"Type your username",
			"We read the public chess.com API",
			"Open any game on Lichess"
		]) {
			expect(testSubject.getByRole("heading", { level: 3, name: step })).toBeInTheDocument();
		}
		for (const refusal of ["No engine in here", "No account, no database", "No tracking"]) {
			expect(testSubject.getByRole("heading", { level: 3, name: refusal })).toBeInTheDocument();
		}

		// THEN the No tracking card names the daily puzzle request alongside the other calls
		expect(testSubject.getByText(NO_TRACKING_BODY)).toBeInTheDocument();

		// THEN the footer carries the year and the external links
		expect(testSubject.getByText(`© ${CURRENT_YEAR} Blunderful`)).toBeInTheDocument();
		expect(testSubject.getByRole("link", { name: "chess.com" })).toHaveAttribute(
			"href",
			"https://www.chess.com"
		);
		expect(testSubject.getByRole("link", { name: "lichess.org" })).toHaveAttribute(
			"href",
			"https://lichess.org"
		);
		expect(testSubject.getByRole("link", { name: /Back to top/ })).toHaveAttribute("href", "#top");
		expect(document.getElementById("top")).not.toBeNull();
	});

	it("toggles the theme from the header", async () => {
		// GIVEN the landing page with its theme switch
		const user = userEvent.setup();
		const testSubject = renderWithProviders(<LandingPage />);
		const toggle = testSubject.getByRole("button", { name: /Switch to (light|dark) theme/ });
		const initial = toggle.getAttribute("aria-label");

		// WHEN the visitor flips the theme
		await user.click(toggle);

		// THEN the switch offers the opposite direction
		expect(toggle).toHaveAttribute(
			"aria-label",
			initial === "Switch to light theme" ? "Switch to dark theme" : "Switch to light theme"
		);
	});
});
