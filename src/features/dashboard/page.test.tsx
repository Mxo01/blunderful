import { useState, type ReactNode } from "react";
import { describe, expect, it, vi } from "vite-plus/test";
import { render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { createMemoryRouter, Outlet, RouterProvider } from "react-router";
import { TooltipProvider } from "@/components/ui/tooltip";
import type { GamesState } from "@/app/use-games";
import type { Game, Outcome } from "@/lib/chesscom/types";
import { loadOpenings } from "@/lib/openings/dataset";
import type { Opening, OpeningsDataset } from "@/lib/openings/types";
import { BASE_PLAYED_AT, DAY, MINUTE, makeGame, makeState } from "@/test/fixtures";
import { OverviewPage } from "./page";

vi.mock("@/lib/openings/dataset", () => ({
	loadOpenings: vi.fn<typeof import("@/lib/openings/dataset").loadOpenings>()
}));

const SICILIAN_ID = "b90-sicilian-defense-najdorf";
const SICILIAN_NAME = "Sicilian Defense Najdorf";
const ITALIAN_NAME = "Italian Game";
const SUGGESTION_GAMES = 3;
const DRILL_GAMES = 17;

const makeOpening = (id: string, name: string): Opening => ({
	id,
	eco: "B90",
	name,
	pgn: "1. e4 c5",
	uci: "e2e4 c7c5",
	epd: "test-epd"
});

const OPENINGS_DATASET: OpeningsDataset = {
	version: 1,
	source: "test-source",
	license: "test-license",
	openings: [makeOpening(SICILIAN_ID, SICILIAN_NAME), makeOpening("c50-italian-game", ITALIAN_NAME)]
};

vi.mock("recharts", async () => {
	const Chart = ({ children }: { children?: ReactNode }) => <div>{children}</div>;
	const Blank = () => null;
	return {
		ResponsiveContainer: Chart,
		LineChart: Chart,
		BarChart: Chart,
		ComposedChart: Chart,
		CartesianGrid: Blank,
		Line: Blank,
		Bar: Chart,
		Cell: Blank,
		XAxis: Blank,
		YAxis: Blank,
		Tooltip: Blank
	};
});

const SKELETON_COUNT = 4 + 8 + 3;
const RETRY_LABEL = "Try again";

/** Renders the page with a swappable outlet context, mimicking a refresh. */
function StateSwap({ states }: { states: GamesState[] }) {
	const [index, setIndex] = useState(0);
	const state = states[index] ?? states[0];

	return (
		<>
			{states.length > 1 ? (
				<button
					type="button"
					onClick={() => setIndex((current) => Math.min(current + 1, states.length - 1))}
				>
					next state
				</button>
			) : null}
			<Outlet context={state} />
		</>
	);
}

function renderOverview(state: GamesState | GamesState[], route = "/u/erik") {
	const states = Array.isArray(state) ? state : [state];
	const router = createMemoryRouter(
		[
			{
				path: "/u/:username",
				element: <StateSwap states={states} />,
				children: [{ index: true, element: <OverviewPage /> }]
			}
		],
		{ initialEntries: [route] }
	);
	return render(
		<TooltipProvider>
			<RouterProvider router={router} />
		</TooltipProvider>
	);
}

/** The KPI card that owns a label, so "n/a" can be read unambiguously. */
function kpiCard(label: string) {
	const labelNode = screen.getByText(label);
	return within(labelNode.parentElement as HTMLElement);
}

function makeSessionGames(): Game[] {
	return [
		makeGame({
			id: "g1",
			playedAt: BASE_PLAYED_AT,
			outcome: "win",
			opponent: "Strongest",
			opponentRating: 1600,
			myRating: 1550,
			timeClass: "blitz",
			opening: "Sicilian Defence Najdorf",
			myAccuracy: 82.5
		}),
		makeGame({
			id: "g2",
			playedAt: BASE_PLAYED_AT - 10 * MINUTE,
			outcome: "loss",
			flagged: true,
			opponent: "Second",
			opponentRating: 1400,
			myRating: 1500,
			timeClass: "blitz",
			opening: "Sicilian Defence Dragon",
			myAccuracy: 70
		}),
		makeGame({
			id: "g3",
			playedAt: BASE_PLAYED_AT - 2 * DAY,
			outcome: "draw",
			opponent: "Third",
			opponentRating: 1500,
			myRating: 1520,
			timeClass: "blitz",
			opening: "Sicilian Defence Alapin",
			myAccuracy: 60
		}),
		makeGame({
			id: "g4",
			playedAt: BASE_PLAYED_AT - 3 * DAY,
			outcome: "win",
			opponent: "Fourth",
			opponentRating: 900,
			myRating: 1000,
			timeClass: "rapid",
			opening: "Italian Game",
			myAccuracy: 90
		})
	];
}

/** Oldest first: a loss, then the following game one minute later, six times. */
function makeTiltPairs(secondOutcome: Outcome, pairs = 6): Game[] {
	const games: Game[] = [];
	for (let index = 0; index < pairs; index += 1) {
		const start = BASE_PLAYED_AT - (pairs - index) * DAY;
		games.push(
			makeGame({ id: `loss-${index}`, playedAt: start, outcome: "loss", opponent: `Loss ${index}` })
		);
		games.push(
			makeGame({
				id: `next-${index}`,
				playedAt: start + MINUTE,
				outcome: secondOutcome,
				opponent: `Next ${index}`
			})
		);
	}
	return games.reverse();
}

/** Oldest first: six well-rested wins, then six losses one minute apart. */
function makeTiltedLosingRun(): Game[] {
	const games: Game[] = [];
	for (let index = 0; index < 6; index += 1) {
		games.push(
			makeGame({
				id: `win-${index}`,
				playedAt: BASE_PLAYED_AT - (12 - index) * DAY,
				outcome: "win",
				opponent: `Calm ${index}`
			})
		);
	}
	for (let index = 0; index < 6; index += 1) {
		games.push(
			makeGame({
				id: `loss-${index}`,
				playedAt: BASE_PLAYED_AT - DAY + index * MINUTE,
				outcome: "loss",
				opponent: `Tilted ${index}`
			})
		);
	}
	return games.reverse();
}

describe("OverviewPage", () => {
	it("shows the skeleton while the sync is loading", () => {
		// GIVEN a loading state
		// WHEN the page renders
		const testSubject = renderOverview(makeState({ status: "loading" }));

		// THEN the placeholder grid is shown and no KPI is
		expect(testSubject.container.querySelectorAll('[data-slot="skeleton"]')).toHaveLength(
			SKELETON_COUNT
		);
		expect(testSubject.queryByText("Games")).not.toBeInTheDocument();
	});

	it("shows the error and retries with force", async () => {
		// GIVEN a failed sync with a message
		const refresh = vi.fn<GamesState["refresh"]>();
		const testSubject = renderOverview(
			makeState({ status: "error", error: "chess.com is down", refresh })
		);

		// THEN the message is the body of the empty state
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
		const testSubject = renderOverview(makeState({ status: "error", error: null }));

		// THEN only the title remains
		expect(testSubject.getByText("Could not read those games")).toBeInTheDocument();
		expect(testSubject.queryByText("chess.com is down")).not.toBeInTheDocument();
	});

	it("shows the empty state when the account has no games", () => {
		// GIVEN a ready state with nothing to show
		// WHEN the page renders
		const testSubject = renderOverview(makeState({ games: [] }));

		// THEN the empty copy replaces the dashboard
		expect(testSubject.getByText("No finished games found")).toBeInTheDocument();
		expect(testSubject.queryByText("What the numbers say")).not.toBeInTheDocument();
	});

	it("renders the full dashboard for a mixed account", () => {
		// GIVEN four games across two cadences, with accuracy and a weak family
		// WHEN the page renders
		const testSubject = renderOverview(makeState({ games: makeSessionGames() }));

		// THEN the KPIs read from the games
		expect(testSubject.getByText("3 days played")).toBeInTheDocument();
		expect(testSubject.getByText("2W · 1L · 1D")).toBeInTheDocument();
		expect(testSubject.getByText("of 1 losses")).toBeInTheDocument();
		expect(testSubject.getByText("Peak 1550 in Blitz")).toBeInTheDocument();
		expect(testSubject.getByText("12.5s")).toBeInTheDocument();
		expect(testSubject.getByText("75.6")).toBeInTheDocument();
		expect(testSubject.getByText("over 4 games")).toBeInTheDocument();
		expect(testSubject.getByText("vs Strongest")).toBeInTheDocument();
		expect(testSubject.getByText("1 win")).toBeInTheDocument();
		expect(testSubject.getByText("Best run: 1 wins")).toBeInTheDocument();

		// AND only the cadences that were actually played get a pill
		expect(testSubject.getByRole("button", { name: /^All/ })).toHaveAttribute(
			"aria-pressed",
			"true"
		);
		expect(testSubject.getByRole("button", { name: /^Blitz/ })).toBeInTheDocument();
		expect(testSubject.getByRole("button", { name: /^Rapid/ })).toBeInTheDocument();
		expect(testSubject.queryByRole("button", { name: /^Bullet/ })).not.toBeInTheDocument();
		expect(testSubject.queryByRole("button", { name: /^Daily/ })).not.toBeInTheDocument();

		// AND the charts and insight cards use the computed copy
		expect(testSubject.getByText("Rating over time")).toBeInTheDocument();
		expect(
			testSubject.getByText("chess.com reports its own accuracy on 4 of these games.")
		).toBeInTheDocument();
		expect(testSubject.getByText(/Only 1 games came right after a loss/)).toBeInTheDocument();
		expect(
			testSubject.getByText(
				"Your worst family is the Sicilian Defence: 50% score across 3 games. Every other opening does better."
			)
		).toBeInTheDocument();
		expect(
			testSubject.getByText("Rapid is your best cadence at 100%, Blitz your worst at 50%.")
		).toBeInTheDocument();
		expect(testSubject.getByText("Last 4 games")).toBeInTheDocument();

		// AND the openings to drill card shows its threshold notice
		expect(testSubject.getByText("Openings to drill")).toBeInTheDocument();
		expect(testSubject.getByText("Not enough games yet")).toBeInTheDocument();
	});

	it("filters the dashboard by cadence", async () => {
		// GIVEN the mixed account
		const testSubject = renderOverview(makeState({ games: makeSessionGames() }));
		const user = userEvent.setup();

		// WHEN the Blitz pill is pressed
		await user.click(testSubject.getByRole("button", { name: /^Blitz/ }));

		// THEN that pill is active and every KPI narrows to Blitz
		expect(testSubject.getByRole("button", { name: /^Blitz/ })).toHaveAttribute(
			"aria-pressed",
			"true"
		);
		expect(testSubject.getByRole("button", { name: /^All/ })).toHaveAttribute(
			"aria-pressed",
			"false"
		);
		expect(kpiCard("Games").getByText("3")).toBeInTheDocument();
		expect(testSubject.getByText("Peak 1550 in Blitz")).toBeInTheDocument();

		// WHEN All is pressed again
		await user.click(testSubject.getByRole("button", { name: /^All/ }));

		// THEN the whole account is back
		expect(kpiCard("Games").getByText("4")).toBeInTheDocument();
	});

	it("falls back to n/a where chess.com shared nothing", () => {
		// GIVEN losses with no accuracy, no clock data and no wins
		const games = [
			makeGame({
				id: "l1",
				playedAt: BASE_PLAYED_AT,
				outcome: "loss",
				myAccuracy: null,
				secondsPerMove: null,
				opening: null
			}),
			makeGame({
				id: "l2",
				playedAt: BASE_PLAYED_AT - 10 * MINUTE,
				outcome: "loss",
				myAccuracy: null,
				secondsPerMove: null,
				opening: null
			})
		];

		// WHEN the page renders
		const testSubject = renderOverview(makeState({ games }));

		// THEN every missing number is written as n/a
		expect(testSubject.getAllByText("n/a")).toHaveLength(3);
		expect(testSubject.getByText("chess.com shared none")).toBeInTheDocument();
		expect(testSubject.getByText("no wins yet")).toBeInTheDocument();
		// AND the accuracy chart is not mounted
		expect(testSubject.queryByText(/reports its own accuracy/)).not.toBeInTheDocument();
		// AND the insight cards use their fallback copy
		expect(
			testSubject.getByText(
				"No opening has at least three games yet, so there is nothing to blame."
			)
		).toBeInTheDocument();
		expect(testSubject.getByText("Every game is Blitz: 0% score over 2.")).toBeInTheDocument();
		expect(testSubject.getByText("2 losses")).toBeInTheDocument();
	});

	it("falls back to n/a when a refresh removes the filtered cadence", async () => {
		// GIVEN a rapid game, with a later state that has only blitz games
		const rapidOnly = makeState({
			games: [makeGame({ id: "r1", timeClass: "rapid", myAccuracy: null, secondsPerMove: null })]
		});
		const blitzOnly = makeState({
			games: [makeGame({ id: "b1", timeClass: "blitz", myAccuracy: null, secondsPerMove: null })]
		});
		const testSubject = renderOverview([rapidOnly, blitzOnly]);
		const user = userEvent.setup();

		// WHEN rapid is selected and then the data changes underneath
		await user.click(testSubject.getByRole("button", { name: /^Rapid/ }));
		await user.click(testSubject.getByRole("button", { name: "next state" }));

		// THEN the filtered view is empty and every derived value degrades
		expect(kpiCard("Rating").getByText("n/a")).toBeInTheDocument();
		expect(kpiCard("Streak").getByText("n/a")).toBeInTheDocument();
		expect(testSubject.getByText("Peak 0 in Rapid")).toBeInTheDocument();
		expect(testSubject.getByText("No games.")).toBeInTheDocument();
		expect(testSubject.getByText(/Only 0 games came right after a loss/)).toBeInTheDocument();
		expect(
			testSubject.getByText(
				"No opening has at least three games yet, so there is nothing to blame."
			)
		).toBeInTheDocument();
	});

	const streakCases: { outcomes: Outcome[]; label: string }[] = [
		{ outcomes: ["win"], label: "1 win" },
		{ outcomes: ["win", "win"], label: "2 wins" },
		{ outcomes: ["loss"], label: "1 loss" },
		{ outcomes: ["loss", "loss"], label: "2 losses" },
		{ outcomes: ["draw"], label: "1 draw" },
		{ outcomes: ["draw", "draw"], label: "2 draws" }
	];

	it.each(streakCases)("words a run of $label", ({ outcomes, label }) => {
		// GIVEN consecutive games with the same outcome, newest first
		const games = outcomes.map((outcome, index) =>
			makeGame({
				id: `streak-${index}`,
				playedAt: BASE_PLAYED_AT - index * MINUTE,
				outcome
			})
		);

		// WHEN the page renders
		const testSubject = renderOverview(makeState({ games }));

		// THEN the streak is spelled out with the right plural
		expect(testSubject.getByText(label)).toBeInTheDocument();
	});

	it("picks the weakest of several well-played openings", () => {
		// GIVEN two families with three games each: one winning, one losing
		const winning = Array.from({ length: 3 }, (_, index) =>
			makeGame({
				id: `italian-${index}`,
				playedAt: BASE_PLAYED_AT - (index + 6) * DAY,
				outcome: "win",
				opening: "Italian Game Classical"
			})
		);
		const losing = Array.from({ length: 3 }, (_, index) =>
			makeGame({
				id: `sicilian-${index}`,
				playedAt: BASE_PLAYED_AT - index * DAY,
				outcome: "loss",
				opening: "Sicilian Defence Najdorf"
			})
		);

		// WHEN the page renders
		const testSubject = renderOverview(makeState({ games: [...losing, ...winning] }));

		// THEN the losing family is named as the worst
		expect(
			testSubject.getByText(
				"Your worst family is the Sicilian Defence: 0% score across 3 games. Every other opening does better."
			)
		).toBeInTheDocument();
	});

	it("praises a next game that scores better than the baseline", () => {
		// GIVEN six wins right after losses
		const games = makeTiltPairs("win");

		// WHEN the page renders
		const testSubject = renderOverview(makeState({ games }));

		// THEN the tilt insight says there is no tilt
		expect(
			testSubject.getByText(
				"No tilt: after a loss you score 100%, better than your 50% overall. The next game is not the problem."
			)
		).toBeInTheDocument();
	});

	it("blames the next game when it scores worse than the baseline", () => {
		// GIVEN six losses in a row after a rested run of wins
		const games = makeTiltedLosingRun();

		// WHEN the page renders
		const testSubject = renderOverview(makeState({ games }));

		// THEN the tilt insight spells out how much is given back
		expect(
			testSubject.getByText(
				"After a loss you score 0%, down from 50% overall: you give back 50% on the game right after a defeat."
			)
		).toBeInTheDocument();
	});

	it("shows a drill suggestion for an account past the games threshold", async () => {
		// GIVEN enough games with a repeatedly losing opening
		const games = [
			...Array.from({ length: SUGGESTION_GAMES }, (_, index) =>
				makeGame({
					id: `sicilian-${index}`,
					playedAt: BASE_PLAYED_AT - index * DAY,
					outcome: "loss",
					opening: "Sicilian Defence Najdorf"
				})
			),
			...Array.from({ length: DRILL_GAMES }, (_, index) =>
				makeGame({
					id: `italian-${index}`,
					playedAt: BASE_PLAYED_AT - (index + SUGGESTION_GAMES) * DAY,
					outcome: "win",
					opening: ITALIAN_NAME
				})
			)
		];
		vi.mocked(loadOpenings).mockResolvedValue(OPENINGS_DATASET);

		// WHEN the page renders
		const testSubject = renderOverview(makeState({ games }));

		// THEN the openings to drill card links into the drill route
		expect(
			await testSubject.findByRole("link", { name: `Drill ${SICILIAN_NAME}` })
		).toHaveAttribute("href", `/learn/openings/drill?opening=${encodeURIComponent(SICILIAN_ID)}`);
	});
});
