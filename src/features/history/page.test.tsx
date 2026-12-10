import { describe, expect, it, vi } from "vite-plus/test";
import { render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { createMemoryRouter, Outlet, RouterProvider } from "react-router";
import { TooltipProvider } from "@/components/ui/tooltip";
import type { GamesState } from "@/app/use-games";
import type { Game } from "@/lib/chesscom/types";
import { BASE_PLAYED_AT, DAY, makeGame, makeState } from "@/test/fixtures";
import { HistoryPage } from "./page";

const PAGE_SIZE = 40;
const LOADING_ROWS = 8;
const RETRY_LABEL = "Try again";

function renderHistory(state: GamesState) {
	const router = createMemoryRouter(
		[
			{
				path: "/u/:username",
				element: <Outlet context={state} />,
				children: [{ index: true, element: <HistoryPage /> }]
			}
		],
		{ initialEntries: ["/u/erik"] }
	);
	return render(
		<TooltipProvider>
			<RouterProvider router={router} />
		</TooltipProvider>
	);
}

function makeTableGames(count: number): Game[] {
	return Array.from({ length: count }, (_, index) =>
		makeGame({
			id: `game-${index}`,
			playedAt: BASE_PLAYED_AT - index * DAY,
			opponent: `Opponent ${index}`
		})
	);
}

function makeFilterGames(): Game[] {
	return [
		makeGame({
			id: "win-white-blitz",
			playedAt: BASE_PLAYED_AT,
			outcome: "win",
			color: "white",
			timeClass: "blitz",
			opponent: "Alpha"
		}),
		makeGame({
			id: "loss-black-rapid",
			playedAt: BASE_PLAYED_AT - DAY,
			outcome: "loss",
			color: "black",
			timeClass: "rapid",
			opponent: "Beta"
		}),
		makeGame({
			id: "draw-white-rapid",
			playedAt: BASE_PLAYED_AT - 2 * DAY,
			outcome: "draw",
			color: "white",
			timeClass: "rapid",
			opponent: "Gamma"
		})
	];
}

function table() {
	return screen.getByRole("table");
}

function visibleRows() {
	return within(table()).getAllByRole("row").length - 1;
}

async function pickOption(label: string, option: string) {
	const user = userEvent.setup();
	await user.click(screen.getByRole("combobox", { name: label }));
	await user.click(await screen.findByRole("option", { name: option }));
}

describe("HistoryPage", () => {
	it("shows the loading rows while the sync runs", () => {
		// GIVEN a loading state
		// WHEN the page renders
		const testSubject = renderHistory(makeState({ status: "loading" }));

		// THEN there are eight shimmering rows and no table
		expect(testSubject.container.querySelectorAll(".animate-pulse")).toHaveLength(LOADING_ROWS);
		expect(testSubject.queryByRole("table")).not.toBeInTheDocument();
	});

	it("shows the error and retries with force", async () => {
		// GIVEN a failed sync with a message
		const refresh = vi.fn<GamesState["refresh"]>();
		const testSubject = renderHistory(
			makeState({ status: "error", error: "chess.com is down", refresh })
		);

		// THEN the message is shown
		expect(testSubject.getByText("Could not read those games")).toBeInTheDocument();
		expect(testSubject.getByText("chess.com is down")).toBeInTheDocument();

		// WHEN the retry button is pressed
		await userEvent.setup().click(testSubject.getByRole("button", { name: RETRY_LABEL }));

		// THEN a forced refresh is requested
		expect(refresh).toHaveBeenCalledWith(true);
	});

	it("shows the error without a body when there is no message", () => {
		// GIVEN a failed sync with no detail
		// WHEN the page renders
		const testSubject = renderHistory(makeState({ status: "error", error: null }));

		// THEN only the title remains
		expect(testSubject.getByText("Could not read those games")).toBeInTheDocument();
		expect(testSubject.queryByText("chess.com is down")).not.toBeInTheDocument();
	});

	it("pages through the table forty rows at a time", async () => {
		// GIVEN eighty-five games
		const testSubject = renderHistory(makeState({ games: makeTableGames(85) }));
		const user = userEvent.setup();

		// THEN the first page is full and the counter knows the total
		expect(visibleRows()).toBe(PAGE_SIZE);
		expect(testSubject.getByText("85 of 85 games")).toBeInTheDocument();
		expect(testSubject.getByRole("button", { name: `Show ${PAGE_SIZE} more` })).toBeInTheDocument();

		// WHEN the first page is extended
		await user.click(testSubject.getByRole("button", { name: `Show ${PAGE_SIZE} more` }));

		// THEN eighty rows are visible and only five remain
		expect(visibleRows()).toBe(2 * PAGE_SIZE);
		expect(testSubject.getByRole("button", { name: "Show 5 more" })).toBeInTheDocument();

		// WHEN the last five are shown
		await user.click(testSubject.getByRole("button", { name: "Show 5 more" }));

		// THEN every game is on screen and the button is gone
		expect(visibleRows()).toBe(85);
		expect(testSubject.queryByRole("button", { name: /Show .* more/ })).not.toBeInTheDocument();
	});

	it("filters by result and clears with the X", async () => {
		// GIVEN three games with different results
		const testSubject = renderHistory(makeState({ games: makeFilterGames() }));
		const user = userEvent.setup();

		// THEN no clear button exists before a filter is chosen
		expect(
			testSubject.queryByRole("button", { name: "Clear result filter" })
		).not.toBeInTheDocument();

		// WHEN the Won option is picked
		await pickOption("Filter by result", "Won");

		// THEN only the win remains and the clear button appears
		expect(testSubject.getByText("1 of 3 games")).toBeInTheDocument();
		expect(testSubject.getByRole("button", { name: "Clear result filter" })).toBeInTheDocument();

		// WHEN the clear button is pressed
		await user.click(testSubject.getByRole("button", { name: "Clear result filter" }));

		// THEN every game is back and the clear button is gone again
		expect(testSubject.getByText("3 of 3 games")).toBeInTheDocument();
		expect(
			testSubject.queryByRole("button", { name: "Clear result filter" })
		).not.toBeInTheDocument();
	});

	it("filters by colour and cadence", async () => {
		// GIVEN three games across both colours and two cadences
		const testSubject = renderHistory(makeState({ games: makeFilterGames() }));
		const user = userEvent.setup();

		// WHEN White is picked
		await pickOption("Filter by colour", "White");

		// THEN the two white games remain and the clear button appears
		expect(testSubject.getByText("2 of 3 games")).toBeInTheDocument();
		expect(testSubject.getByRole("button", { name: "Clear colour filter" })).toBeInTheDocument();

		// WHEN the colour filter is cleared
		await user.click(testSubject.getByRole("button", { name: "Clear colour filter" }));

		// THEN everything is back
		expect(testSubject.getByText("3 of 3 games")).toBeInTheDocument();

		// WHEN Rapid is picked
		await pickOption("Filter by cadence", "Rapid");

		// THEN the two rapid games remain
		expect(testSubject.getByText("2 of 3 games")).toBeInTheDocument();
		expect(testSubject.getByRole("button", { name: "Clear cadence filter" })).toBeInTheDocument();

		// WHEN the cadence filter is cleared
		await user.click(testSubject.getByRole("button", { name: "Clear cadence filter" }));

		// THEN everything is back once more
		expect(testSubject.getByText("3 of 3 games")).toBeInTheDocument();
	});

	it("searches by opponent and empties on no match", async () => {
		// GIVEN three games with distinct opponents
		const testSubject = renderHistory(makeState({ games: makeFilterGames() }));
		const user = userEvent.setup();
		const search = testSubject.getByRole("textbox", { name: "Filter by opponent" });

		// WHEN part of an opponent name is typed
		await user.type(search, "bet");

		// THEN only that opponent matches
		expect(testSubject.getByText("1 of 3 games")).toBeInTheDocument();
		expect(within(table()).getByText("Beta")).toBeInTheDocument();

		// WHEN the search is cleared
		await user.clear(search);

		// THEN every game is back
		expect(testSubject.getByText("3 of 3 games")).toBeInTheDocument();

		// WHEN nothing can match
		await user.type(search, "zzz");

		// THEN the empty state replaces the table
		expect(testSubject.getByText("No game matches these filters")).toBeInTheDocument();
		expect(testSubject.queryByRole("table")).not.toBeInTheDocument();
	});

	it("renders both brand buttons with their real targets", () => {
		// GIVEN a standard game and one with a custom starting position
		const standard = makeGame({
			id: "standard",
			opponent: "Alpha",
			moves: ["e4", "c5"],
			plyCount: 2,
			url: "https://www.chess.com/game/live/standard"
		});
		const custom = makeGame({
			id: "custom",
			opponent: "Beta",
			customStart: true,
			url: "https://www.chess.com/game/live/custom"
		});

		// WHEN the page renders
		const testSubject = renderHistory(makeState({ games: [standard, custom] }));

		// THEN the standard game opens on the Lichess analysis board
		const lichessLinks = testSubject
			.getAllByRole("link")
			.filter((link) => link.getAttribute("href")?.startsWith("https://lichess.org/analysis/pgn/"));
		expect(lichessLinks).toHaveLength(2);
		expect(lichessLinks[0]).toHaveAttribute(
			"href",
			`https://lichess.org/analysis/pgn/${encodeURIComponent("e4")}_${encodeURIComponent("c5")}#2`
		);

		// AND the chess.com buttons point at the game page
		expect(
			testSubject.getAllByRole("link", { name: "Open the game against Alpha on chess.com" })[0]
		).toHaveAttribute("href", "https://www.chess.com/game/live/standard");
		expect(
			testSubject.getAllByRole("link", { name: "Open the game against Beta on chess.com" })[0]
		).toHaveAttribute("href", "https://www.chess.com/game/live/custom");

		// AND the custom position cannot use the analysis board
		const analysisLinks = testSubject
			.getAllByRole("link")
			.filter((link) => link.getAttribute("href") === custom.url);
		expect(analysisLinks.length).toBeGreaterThan(0);
	});

	it("marks a flag, a missing accuracy and every cadence", () => {
		// GIVEN a flagged loss without accuracy and a win with it
		const games = [
			makeGame({
				id: "flagged",
				playedAt: BASE_PLAYED_AT,
				outcome: "loss",
				color: "black",
				flagged: true,
				myAccuracy: null,
				timeClass: "bullet",
				opponent: "Alpha"
			}),
			makeGame({
				id: "accurate",
				playedAt: BASE_PLAYED_AT - DAY,
				outcome: "win",
				color: "white",
				flagged: false,
				myAccuracy: 82.5,
				timeClass: "daily",
				opponent: "Beta"
			})
		];

		// WHEN the page renders
		const testSubject = renderHistory(makeState({ games }));

		// THEN the flagged game is marked in both layouts
		expect(testSubject.getAllByLabelText("lost on time")).toHaveLength(2);
		// AND the missing accuracy reads n/a while the shared one keeps a decimal
		expect(within(table()).getByText("n/a")).toBeInTheDocument();
		expect(within(table()).getByText("82.5")).toBeInTheDocument();
		// AND both cadence chips are labelled
		expect(within(table()).getByText("Bullet")).toBeInTheDocument();
		expect(within(table()).getByText("Daily")).toBeInTheDocument();
		// AND colour and result are announced for screen readers
		expect(within(table()).getAllByText("black").length).toBeGreaterThan(0);
		expect(within(table()).getByText("loss")).toBeInTheDocument();
		expect(within(table()).getByText("win")).toBeInTheDocument();
	});
});
