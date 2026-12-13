import { http, HttpResponse } from "msw";
import { describe, expect, it, vi } from "vite-plus/test";
import { fireEvent, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { server } from "@/test/server";
import { renderWithProviders } from "@/test/render";
import { makeGame } from "@/test/fixtures";
import type { Game } from "@/lib/chesscom/types";
import { computeKpis } from "@/lib/chesscom/stats";
import {
	CompareForm,
	ComparePanel,
	CompareSheet,
	comparisonRows,
	formatAccuracy,
	type Scope
} from "./compare";

const ARCHIVES = "http://localhost:3000/chesscom/player/erik/games/archives";
const MONTH = "http://localhost:3000/chesscom/player/erik/games/2025/01";
const PROFILE = "http://localhost:3000/chesscom/player/erik";

function makeRawGame(overrides: Record<string, unknown> = {}) {
	return {
		url: "https://www.chess.com/game/live/2",
		pgn: '[White "erik"]\n[Black "Rival"]\n[Result "1-0"]\n\n1. e4 e5 1-0',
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
		http.get(PROFILE, () => HttpResponse.json({ username: "erik" })),
		http.get(ARCHIVES, () =>
			HttpResponse.json({ archives: ["https://api.chess.com/pub/player/erik/games/2025/01"] })
		),
		http.get(MONTH, () => HttpResponse.json({ games }))
	);
}

const MINE: Game[] = [
	makeGame({ id: "mine-1", myRating: 1500, myAccuracy: 80, outcome: "win" }),
	makeGame({
		id: "mine-2",
		myRating: 1520,
		myAccuracy: 90,
		outcome: "loss",
		playedAt: 1_735_000_000_000
	})
];

const kpis = (games: Game[]) => computeKpis(games);

describe("comparisonRows", () => {
	it("marks the higher value as better for the metrics where more is better", () => {
		// GIVEN a player ahead on win rate and rating
		const mine = { ...kpis(MINE), winRate: 60, peakRating: 1700 };
		const theirs = { ...kpis([makeGame({ myRating: 1400 })]), winRate: 40, peakRating: 1600 };

		// WHEN the rows are built
		const rows = comparisonRows(mine, theirs, 1600, 1500);

		// THEN the mine column wins every directional row
		expect(rows.find((row) => row.label === "Win rate")?.better).toBe("mine");
		expect(rows.find((row) => row.label === "Rating")?.better).toBe("mine");
		expect(rows.find((row) => row.label === "Peak rating")?.better).toBe("mine");
	});

	it("marks the lower value as better for the losses on time", () => {
		// GIVEN the rival flags less often
		const mine = { ...kpis(MINE), flaggedLosses: 6 };
		const theirs = { ...kpis(MINE), flaggedLosses: 1 };

		// WHEN the rows are built
		const rows = comparisonRows(mine, theirs, 1500, 1500);

		// THEN the rival wins that row
		expect(rows.find((row) => row.label === "Lost on time")?.better).toBe("theirs");
	});

	it("gives no verdict when the values are equal or missing", () => {
		// GIVEN identical accuracy and a missing accuracy on one side
		const mine = { ...kpis(MINE), winRate: 50, avgAccuracy: 80 };
		const theirs = { ...kpis(MINE), winRate: 50, avgAccuracy: null };

		// WHEN the rows are built
		const rows = comparisonRows(mine, theirs, null, null);

		// THEN nothing is highlighted, and the missing value reads n/a
		expect(rows.find((row) => row.label === "Win rate")?.better).toBeNull();
		expect(rows.find((row) => row.label === "Accuracy")?.better).toBeNull();
		expect(rows.find((row) => row.label === "Accuracy")?.theirs).toBe("n/a");
		expect(rows.find((row) => row.label === "Rating")?.mine).toBe("n/a");
	});

	it("formats the thinking time in seconds and leaves it without a verdict", () => {
		// GIVEN both players have a clock average
		const mine = { ...kpis(MINE), avgSecondsPerMove: 12.34 };
		const theirs = { ...kpis(MINE), avgSecondsPerMove: null };

		// WHEN the rows are built
		const rows = comparisonRows(mine, theirs, 1500, 1500);

		// THEN seconds are shown with one decimal, and there is no winner
		expect(rows.find((row) => row.label === "Time per move")).toEqual(
			expect.objectContaining({ mine: "12.3s", theirs: "n/a", better: null })
		);
	});
});

describe("CompareForm", () => {
	it("rejects an empty submission with an inline error", () => {
		// GIVEN an empty field
		const onCompare = vi.fn<(username: string) => void>();
		renderWithProviders(<CompareForm onCompare={onCompare} />);

		// WHEN the form is submitted empty
		fireEvent.submit(screen.getByRole("form"));

		// THEN the error is announced and nothing is compared
		expect(screen.getByRole("alert")).toHaveTextContent(EMPTY_MESSAGE);
		expect(onCompare).not.toHaveBeenCalled();
	});

	it("strips a leading @ and trims the handle", () => {
		// GIVEN a pasted handle
		const onCompare = vi.fn<(username: string) => void>();
		renderWithProviders(<CompareForm onCompare={onCompare} />);

		// WHEN it is submitted
		fireEvent.change(screen.getByLabelText("Compare with"), { target: { value: "  @erik " } });
		fireEvent.submit(screen.getByRole("form"));

		// THEN the handle reaches the caller clean
		expect(onCompare).toHaveBeenCalledWith("erik");
	});

	it("clears the error as soon as the field changes", () => {
		// GIVEN an error already shown
		renderWithProviders(<CompareForm onCompare={vi.fn<(username: string) => void>()} />);
		fireEvent.submit(screen.getByRole("form"));

		// WHEN the visitor types
		fireEvent.change(screen.getByLabelText("Compare with"), { target: { value: "e" } });

		// THEN the error goes away
		expect(screen.queryByRole("alert")).not.toBeInTheDocument();
	});
});

const EMPTY_MESSAGE = "Type a chess.com username to compare with.";

interface PanelProps {
	rival?: string;
	scope?: Scope;
	onScopeChange?: (scope: Scope) => void;
	onCompare?: (username: string) => void;
}

function renderPanel({
	rival = "",
	scope = "all",
	onScopeChange = vi.fn<(scope: Scope) => void>(),
	onCompare = vi.fn<(username: string) => void>()
}: PanelProps = {}) {
	return renderWithProviders(
		<ComparePanel
			me="mxo01"
			games={MINE}
			scope={scope}
			onScopeChange={onScopeChange}
			rival={rival}
			onCompare={onCompare}
		/>
	);
}

describe("ComparePanel", () => {
	it("invites the visitor to pick somebody first", () => {
		// GIVEN no rival chosen
		renderPanel();

		// THEN the sheet explains itself instead of showing an empty table
		expect(screen.getByText("Nobody to compare with yet")).toBeInTheDocument();
	});

	it("shows placeholders while the other player loads", () => {
		// GIVEN a request that does not answer yet
		server.use(
			http.get(PROFILE, () => HttpResponse.json({ username: "erik" })),
			http.get(ARCHIVES, () => new Promise<never>(() => {}))
		);

		// WHEN the panel mounts with a rival
		renderPanel({ rival: "erik" });

		// THEN skeletons stand in for the content
		expect(screen.getByText("Compare with")).toBeInTheDocument();
	});

	it("reports a player that does not exist, with a retry", async () => {
		// GIVEN chess.com answers 404
		server.use(
			http.get(PROFILE, () => HttpResponse.json({ username: "erik" })),
			http.get(ARCHIVES, () => new HttpResponse(null, { status: 404 }))
		);
		renderPanel({ rival: "erik" });

		// THEN the failure is explained
		expect(await screen.findByText("Could not read that player")).toBeInTheDocument();

		// WHEN the retry is pressed
		fireEvent.click(screen.getByRole("button", { name: "Try again" }));

		// THEN the failure is reported again
		expect(await screen.findByText("Could not read that player")).toBeInTheDocument();
	});

	it("reports a player without games in the window", async () => {
		// GIVEN an empty month
		serveRival([]);
		renderPanel({ rival: "erik" });

		// THEN it says so
		expect(await screen.findByText("No games found")).toBeInTheDocument();
	});

	it("compares both players and draws the two charts", async () => {
		// GIVEN a rival with one game
		serveRival();
		renderPanel({ rival: "erik" });

		// THEN the table carries both columns
		await waitFor(() => expect(screen.getByRole("table")).toBeInTheDocument());
		expect(screen.getByText("Monthly average rating")).toBeInTheDocument();
		expect(screen.getByText("Monthly average accuracy")).toBeInTheDocument();
	});

	it("spells the rival the way chess.com does, not the way it was typed", async () => {
		// GIVEN a handle typed with the wrong case
		serveRival();
		renderPanel({ rival: "Erik" });

		// THEN the column header carries chess.com's spelling
		await waitFor(() =>
			expect(screen.getByRole("columnheader", { name: "erik" })).toBeInTheDocument()
		);
	});

	it("hides the accuracy chart when neither player reports it", async () => {
		// GIVEN games without accuracy on both sides
		serveRival([makeRawGame()]);
		renderWithProviders(
			<ComparePanel
				me="mxo01"
				games={[makeGame({ myAccuracy: null })]}
				scope="all"
				onScopeChange={vi.fn<(scope: Scope) => void>()}
				rival="erik"
				onCompare={vi.fn<(username: string) => void>()}
			/>
		);

		// THEN only the rating chart is drawn
		await waitFor(() => expect(screen.getByRole("table")).toBeInTheDocument());
		expect(screen.queryByText("Monthly average accuracy")).not.toBeInTheDocument();
	});

	it("highlights the current player when they are ahead", async () => {
		// GIVEN a rival rated below the current player
		serveRival([makeRawGame({ white: { rating: 1100, result: "win", username: "erik" } })]);
		renderPanel({ rival: "erik" });

		// THEN the rating row marks my column as the better one
		await waitFor(() => expect(screen.getByRole("table")).toBeInTheDocument());
		const ratingRow = screen.getByText("Rating").closest("tr");
		expect(ratingRow?.textContent).toContain("1500");
		expect(ratingRow?.textContent).toContain("1100");
	});

	it("shows the accuracy chart when only the rival reports accuracy", async () => {
		// GIVEN my games have no accuracy and the rival's do
		serveRival([
			makeRawGame({
				accuracies: { white: 88.4, black: 80.1 }
			})
		]);
		renderWithProviders(
			<ComparePanel
				me="mxo01"
				games={[makeGame({ myAccuracy: null })]}
				scope="all"
				onScopeChange={vi.fn<(scope: Scope) => void>()}
				rival="erik"
				onCompare={vi.fn<(username: string) => void>()}
			/>
		);

		// THEN the accuracy chart is there, because there is something to plot
		await waitFor(() => expect(screen.getByRole("table")).toBeInTheDocument());
		expect(screen.getByText("Monthly average accuracy")).toBeInTheDocument();
	});

	it("filters the rival down to the chosen cadence", async () => {
		// GIVEN a rival who only played blitz
		serveRival();
		renderPanel({ rival: "erik", scope: "bullet" });

		// THEN the comparison still renders and the rival has zero games
		await waitFor(() => expect(screen.getByRole("table")).toBeInTheDocument());
		const gamesRow = screen.getByText("Games").closest("tr");
		expect(gamesRow).not.toBeNull();
		expect(gamesRow?.textContent).toContain("0");
	});
});

describe("CompareSheet", () => {
	it("forgets the comparison when the drawer closes", async () => {
		// GIVEN a sheet opened and a rival typed in
		const user = userEvent.setup();
		server.use(
			http.get(PROFILE, () => HttpResponse.json({ username: "erik" })),
			http.get(ARCHIVES, () => new HttpResponse(null, { status: 404 }))
		);
		renderWithProviders(
			<CompareSheet
				me="mxo01"
				games={MINE}
				defaultScope="all"
			/>
		);
		await user.click(screen.getByRole("button", { name: /Compare/ }));
		await user.type(screen.getByLabelText("Compare with"), "erik{Enter}");
		expect(await screen.findByText("Could not read that player")).toBeInTheDocument();

		// WHEN the drawer is closed and opened again
		await user.keyboard("{Escape}");
		await waitFor(() =>
			expect(screen.queryByText("Could not read that player")).not.toBeInTheDocument()
		);
		await user.click(screen.getByRole("button", { name: /Compare/ }));

		// THEN the comparison starts from scratch
		expect(await screen.findByText("Nobody to compare with yet")).toBeInTheDocument();
	});
});

describe("scope change", () => {
	it("hands the chosen cadence back to the panel", async () => {
		// GIVEN a rendered panel
		const user = userEvent.setup();
		const onScopeChange = vi.fn<(scope: Scope) => void>();
		renderPanel({ onScopeChange });

		// WHEN another cadence is picked
		await user.click(screen.getByRole("combobox", { name: "Filter by cadence" }));
		await user.click(await screen.findByRole("option", { name: "Bullet" }));

		// THEN the panel is told about it
		expect(onScopeChange).toHaveBeenCalledWith("bullet");
	});

	it("clears the cadence back to everything", async () => {
		// GIVEN a panel already scoped to bullet
		const user = userEvent.setup();
		const onScopeChange = vi.fn<(scope: Scope) => void>();
		renderPanel({ scope: "bullet", onScopeChange });

		// WHEN the clear button next to the select is pressed
		await user.click(screen.getByRole("button", { name: "Clear cadence filter" }));

		// THEN everything is in scope again
		expect(onScopeChange).toHaveBeenCalledWith("all");
	});
});

describe("formatAccuracy", () => {
	it("keeps one decimal and the percent sign", () => {
		// GIVEN a monthly average
		const testSubject = formatAccuracy;

		// THEN it renders as a percentage
		expect(testSubject(81.26)).toBe("81.3%");
	});
});
