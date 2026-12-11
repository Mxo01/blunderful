import { http, HttpResponse } from "msw";
import { describe, expect, it, vi } from "vite-plus/test";
import { fireEvent, screen, waitFor } from "@testing-library/react";
import { server } from "@/test/server";
import { renderWithProviders } from "@/test/render";
import { makeGame } from "@/test/fixtures";
import type { Game } from "@/lib/chesscom/types";
import type { Kpis } from "@/lib/chesscom/stats";
import { CompareBar, CompareSection, comparisonRows } from "./compare";

const ARCHIVES = "http://localhost:3000/chesscom/player/erik/games/archives";
const MONTH = "http://localhost:3000/chesscom/player/erik/games/2025/01";

function makeRawGame(overrides: Record<string, unknown> = {}) {
	return {
		url: "https://www.chess.com/game/live/2",
		pgn: '[White "erik"]\n[Black "Rival"]\n[Result "1-0"]\n[Termination "Normal"]\n\n1. e4 e5 1-0',
		time_control: "300",
		end_time: 1_736_000_000,
		rated: true,
		uuid: "rival-game-1",
		time_class: "blitz",
		rules: "chess",
		white: { rating: 1600, result: "win", username: "erik" },
		black: { rating: 1580, result: "resigned", username: "Rival" },
		...overrides
	};
}

function serveRival(games: Record<string, unknown>[] = [makeRawGame()]) {
	server.use(
		http.get(ARCHIVES, () =>
			HttpResponse.json({ archives: ["https://api.chess.com/pub/player/erik/games/2025/01"] })
		),
		http.get(MONTH, () => HttpResponse.json({ games }))
	);
}

/** Only the fields the comparison reads; the rest stays at zero on purpose. */
function makeKpis(overrides: Partial<Kpis> = {}): Kpis {
	return {
		games: 0,
		wins: 0,
		losses: 0,
		draws: 0,
		winRate: 0,
		scoreRate: 0,
		firstPlayedAt: null,
		lastPlayedAt: null,
		avgOpponentRating: 0,
		bestWin: null,
		avgAccuracy: null,
		accuracyGames: 0,
		currentStreak: null,
		longestWinStreak: 0,
		peakRating: 0,
		flaggedLosses: 0,
		avgSecondsPerMove: null,
		tiltGames: 0,
		tiltScoreRate: null,
		baselineScoreRate: 0,
		activeDays: 0,
		...overrides
	};
}

const MY_GAMES: Game[] = [
	makeGame({ id: "mine-1", myRating: 1500, outcome: "win", opponentRating: 1490 }),
	makeGame({ id: "mine-2", myRating: 1520, outcome: "loss", playedAt: 1_735_000_000_000 })
];

const CASES: {
	name: string;
	mine: Partial<Kpis>;
	theirs: Partial<Kpis>;
	expected: { mine: string; theirs: string };
}[] = [
	{
		name: "games",
		mine: { games: 12 },
		theirs: { games: 30 },
		expected: { mine: "12", theirs: "30" }
	},
	{
		name: "win rate",
		mine: { winRate: 46.4 },
		theirs: { winRate: 52.6 },
		expected: { mine: "46%", theirs: "53%" }
	},
	{
		name: "score",
		mine: { scoreRate: 51.2 },
		theirs: { scoreRate: 49.8 },
		expected: { mine: "51%", theirs: "50%" }
	},
	{
		name: "peak rating",
		mine: { peakRating: 1600 },
		theirs: { peakRating: 1720 },
		expected: { mine: "1600", theirs: "1720" }
	},
	{
		name: "average opponent",
		mine: { avgOpponentRating: 1480 },
		theirs: { avgOpponentRating: 1610 },
		expected: { mine: "1480", theirs: "1610" }
	},
	{
		name: "accuracy",
		mine: { avgAccuracy: 80.12 },
		theirs: { avgAccuracy: null },
		expected: { mine: "80.1", theirs: "n/a" }
	},
	{
		name: "time per move",
		mine: { avgSecondsPerMove: null },
		theirs: { avgSecondsPerMove: 7.25 },
		expected: { mine: "n/a", theirs: "7.3s" }
	},
	{
		name: "lost on time",
		mine: { flaggedLosses: 4 },
		theirs: { flaggedLosses: 0 },
		expected: { mine: "4", theirs: "0" }
	}
];

describe("comparisonRows", () => {
	it.each(CASES)("formats $name for both sides", ({ name, mine, theirs, expected }) => {
		// GIVEN two sets of stats
		const testSubject = comparisonRows;

		// WHEN the rows are built
		const rows = testSubject(makeKpis(mine), makeKpis(theirs), null, null);

		// THEN the row carries both values
		const row = rows.find((entry) => entry.label.toLowerCase() === name);
		expect(row).toEqual(expect.objectContaining(expected));
	});

	it("falls back to n/a when neither side has a current rating", () => {
		// GIVEN no rating for either player
		const testSubject = comparisonRows;

		// WHEN the rows are built
		const rows = testSubject(makeKpis(), makeKpis(), null, null);

		// THEN the rating row says n/a twice
		const rating = rows.find((entry) => entry.label === "Rating");
		expect(rating).toEqual({ label: "Rating", mine: "n/a", theirs: "n/a" });
	});
});

describe("CompareBar", () => {
	it("rejects an empty submission with an inline error", () => {
		// GIVEN an empty field
		const onCompare = vi.fn<(username: string) => void>();
		renderWithProviders(<CompareBar onCompare={onCompare} />);

		// WHEN the form is submitted empty
		fireEvent.submit(screen.getByRole("form"));

		// THEN the error is announced and nothing is compared
		expect(screen.getByRole("alert")).toHaveTextContent(
			"Type a chess.com username to compare with."
		);
		expect(onCompare).not.toHaveBeenCalled();
	});

	it("strips a leading @ and trims the handle", () => {
		// GIVEN a field with a pasted handle
		const onCompare = vi.fn<(username: string) => void>();
		renderWithProviders(<CompareBar onCompare={onCompare} />);

		// WHEN it is submitted
		fireEvent.change(screen.getByLabelText("Compare with"), { target: { value: "  @erik " } });
		fireEvent.submit(screen.getByRole("form"));

		// THEN the handle reaches the caller clean
		expect(onCompare).toHaveBeenCalledWith("erik");
	});

	it("clears the error as soon as the field changes", () => {
		// GIVEN an error already shown
		renderWithProviders(<CompareBar onCompare={vi.fn<(username: string) => void>()} />);
		fireEvent.submit(screen.getByRole("form"));
		expect(screen.getByRole("alert")).toBeInTheDocument();

		// WHEN the visitor types
		fireEvent.change(screen.getByLabelText("Compare with"), { target: { value: "e" } });

		// THEN the error goes away
		expect(screen.queryByRole("alert")).not.toBeInTheDocument();
	});
});

describe("CompareSection", () => {
	const render = (overrides: Partial<Parameters<typeof CompareSection>[0]> = {}) =>
		renderWithProviders(
			<CompareSection
				rival="erik"
				me="mxo01"
				myGames={MY_GAMES}
				filter="all"
				onClear={vi.fn()}
				{...overrides}
			/>
		);

	it("shows a skeleton while the other player loads", () => {
		// GIVEN a request that never resolves in time
		server.use(http.get(ARCHIVES, () => new Promise<never>(() => {})));

		// WHEN the section mounts
		render();

		// THEN it reports the name being loaded, not an empty table
		expect(screen.getByText("Compared with erik")).toBeInTheDocument();
	});

	it("reports a player that does not exist, with a retry", async () => {
		// GIVEN chess.com says 404
		server.use(http.get(ARCHIVES, () => new HttpResponse(null, { status: 404 })));

		// WHEN the section mounts
		render();

		// THEN the failure is explained and a retry is offered
		expect(await screen.findByText("Could not read that player")).toBeInTheDocument();
		const retry = screen.getByRole("button", { name: "Try again" });

		// WHEN it is clicked
		fireEvent.click(retry);

		// THEN the request runs again and the failure is reported once more
		expect(await screen.findByText("Could not read that player")).toBeInTheDocument();
	});

	it("reports a player with no games in the window", async () => {
		// GIVEN an archive month with no games
		serveRival([]);

		// WHEN the section mounts
		render();

		// THEN it says so instead of drawing an empty comparison
		expect(await screen.findByText("No games found")).toBeInTheDocument();
	});

	it("compares the two players once the data is there", async () => {
		// GIVEN a rival with one game
		serveRival();

		// WHEN the section mounts
		render();

		// THEN both columns are filled
		await waitFor(() => expect(document.body.textContent).toContain("Compared with erik"), {
			timeout: 3000
		});
		await waitFor(() => expect(screen.getByRole("table")).toBeInTheDocument());
		expect(screen.getByText("mxo01")).toBeInTheDocument();
		expect(screen.getByText("erik")).toBeInTheDocument();
		expect(screen.getByText("Monthly average rating")).toBeInTheDocument();
	});

	it("filters the rival by the same cadence, down to zero games", async () => {
		// GIVEN a rival who only played blitz
		serveRival();

		// WHEN the section is scoped to bullet
		render({ filter: "bullet" });

		// THEN the rival shows no games while the comparison still renders
		await waitFor(() => expect(screen.getByRole("table")).toBeInTheDocument());
		expect(screen.getByText(/Bullet, last 12 months/)).toBeInTheDocument();
		expect(screen.getAllByText("0").length).toBeGreaterThan(0);
	});

	it("handles a player with no games in the current filter", async () => {
		// GIVEN the current player has nothing in this window
		serveRival();

		// WHEN the section mounts with an empty history on my side
		render({ myGames: [] });

		// THEN the comparison still renders, with n/a where my rating would be
		await waitFor(() => expect(screen.getByRole("table")).toBeInTheDocument());
		expect(screen.getAllByText("n/a").length).toBeGreaterThan(0);
	});

	it("hands the clear action back to the page", async () => {
		// GIVEN a rendered comparison
		serveRival();
		const onClear = vi.fn<() => void>();
		render({ onClear });

		// WHEN Clear is pressed
		await waitFor(() => expect(screen.getByRole("button", { name: /Clear/ })).toBeInTheDocument());
		fireEvent.click(screen.getByRole("button", { name: /Clear/ }));

		// THEN the page is told to drop the comparison
		expect(onClear).toHaveBeenCalled();
	});
});
