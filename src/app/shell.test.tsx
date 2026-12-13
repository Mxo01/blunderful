import { act, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { HttpResponse, http } from "msw";
import { lazy, type ReactNode } from "react";
import { Route, Routes } from "react-router";
import { describe, expect, it } from "vite-plus/test";
import type { RawGame } from "@/lib/chesscom/types";
import { renderWithProviders } from "@/test/render";
import { server } from "@/test/server";
import { AppShell } from "./shell";

const BASE = "http://localhost:3000/chesscom";
const USER = "erik";
const PROFILE_URL = `${BASE}/player/${USER}`;
const ARCHIVES_URL = `${BASE}/player/${USER}/games/archives`;

const archiveUrl = (month: string) =>
	`https://api.chess.com/pub/player/${USER}/games/${month.replace("-", "/")}`;
const monthUrl = (month: string) => `${BASE}/player/${USER}/games/${month.replace("-", "/")}`;

function currentMonth() {
	const now = new Date();
	return `${now.getUTCFullYear()}-${String(now.getUTCMonth() + 1).padStart(2, "0")}`;
}

function rawGame(uuid: string): RawGame {
	return {
		url: `https://www.chess.com/game/live/${uuid}`,
		pgn: '[Event "Test"]\n\n1. e4 e5 1-0',
		time_control: "600",
		end_time: 1_700_000_000,
		rated: true,
		uuid,
		time_class: "rapid",
		rules: "chess",
		white: { rating: 1500, result: "win", username: USER },
		black: { rating: 1400, result: "resigned", username: "opponent" }
	};
}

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

function renderShell(route: string, outlet: ReactNode = <p>overview outlet</p>) {
	return renderWithProviders(
		<Routes>
			<Route
				path="/u/:username"
				element={<AppShell />}
			>
				<Route
					index
					element={outlet}
				/>
				<Route
					path="games"
					element={<p>games outlet</p>}
				/>
			</Route>
		</Routes>,
		{ route }
	);
}

const profileWithTitle = () =>
	http.get(PROFILE_URL, () =>
		HttpResponse.json({
			username: USER,
			name: "Erik Allebest",
			title: "GM",
			avatar: "https://images.chesscomfiles.com/avatar.png"
		})
	);

describe("AppShell", () => {
	it("heads the page with the handle chess.com confirms, syncing on load", async () => {
		// GIVEN a titled player and a sync whose month is still loading
		const user = userEvent.setup();
		const month = currentMonth();
		const gates = [deferred<Response>(), deferred<Response>()];
		let calls = 0;
		server.use(
			profileWithTitle(),
			http.get(ARCHIVES_URL, () => HttpResponse.json({ archives: [archiveUrl(month)] })),
			http.get(monthUrl(month), () => {
				const slot = gates[calls];
				calls += 1;
				if (!slot) return HttpResponse.json({ games: [] });
				return slot.promise;
			})
		);

		const testSubject = renderShell("/u/Erik");

		// THEN the typed handle stands in while chess.com is still answering
		expect(testSubject.getByRole("heading", { level: 1, name: "Erik" })).toBeInTheDocument();
		expect(testSubject.getByText("Loading your games…")).toBeInTheDocument();
		const refresh = testSubject.getByRole("button", { name: "Refresh" });
		expect(refresh).toBeDisabled();
		expect(refresh.querySelector("svg")).toHaveClass("animate-spin");
		expect(testSubject.getByRole("link", { name: "Overview" })).toHaveAttribute(
			"aria-current",
			"page"
		);
		expect(testSubject.getByRole("link", { name: "Games" })).not.toHaveAttribute("aria-current");

		// THEN the profile title lands as a badge, and the heading wears chess.com's spelling
		expect(await testSubject.findByText("GM")).toBeInTheDocument();
		expect(testSubject.getByRole("heading", { level: 1, name: "erik" })).toBeInTheDocument();

		// WHEN the month arrives
		await act(async () => {
			gates[0]?.resolve(HttpResponse.json({ games: [rawGame("one")] }));
		});

		// THEN the count replaces the loading copy and refresh is usable
		expect(await testSubject.findByText("1 games in the last 12 months")).toBeInTheDocument();
		expect(testSubject.getByRole("button", { name: "Refresh" })).toBeEnabled();
		expect(
			testSubject.getByRole("button", { name: "Refresh" }).querySelector("svg")
		).not.toHaveClass("animate-spin");
		expect(testSubject.getByText("overview outlet")).toBeInTheDocument();

		// WHEN the visitor refreshes and the refetch is in flight
		await user.click(testSubject.getByRole("button", { name: "Refresh" }));
		await waitFor(() => expect(calls).toBe(2));

		// THEN the control is disabled and spinning until the answer lands
		const refreshing = testSubject.getByRole("button", { name: "Refresh" });
		expect(refreshing).toBeDisabled();
		expect(refreshing.querySelector("svg")).toHaveClass("animate-spin");

		await act(async () => {
			gates[1]?.resolve(HttpResponse.json({ games: [rawGame("two")] }));
		});
		await waitFor(() => expect(testSubject.getByRole("button", { name: "Refresh" })).toBeEnabled());

		// WHEN the theme switch is used
		const toggle = testSubject.getByRole("button", { name: /Switch to (light|dark) theme/ });
		const initial = toggle.getAttribute("aria-label");
		await user.click(toggle);

		// THEN it offers the opposite theme
		expect(toggle).toHaveAttribute(
			"aria-label",
			initial === "Switch to light theme" ? "Switch to dark theme" : "Switch to light theme"
		);
	});

	it("marks Games active on the games route and shows the empty copy", async () => {
		// GIVEN a player without a title and no games at all
		server.use(
			http.get(PROFILE_URL, () => HttpResponse.json({ username: USER })),
			http.get(ARCHIVES_URL, () => HttpResponse.json({ archives: [] }))
		);

		// WHEN the games tab is open
		const testSubject = renderShell("/u/erik/games");

		// THEN the heading is the handle and the empty copy is shown
		expect(testSubject.getByRole("heading", { level: 1, name: "erik" })).toBeInTheDocument();
		expect(await testSubject.findByText("No games found")).toBeInTheDocument();
		expect(testSubject.queryByText("Loading your games…")).toBeNull();
		expect(testSubject.queryByText(/Syncing/)).toBeNull();

		// THEN the Games tab is the active one
		expect(testSubject.getByRole("link", { name: "Games" })).toHaveAttribute(
			"aria-current",
			"page"
		);
		expect(testSubject.getByRole("link", { name: "Overview" })).not.toHaveAttribute("aria-current");
		expect(testSubject.getByText("games outlet")).toBeInTheDocument();
		expect(testSubject.getByRole("button", { name: "Refresh" })).toBeEnabled();
	});

	it("keeps the empty copy when the sync fails", async () => {
		// GIVEN a username chess.com does not know
		server.use(
			http.get(PROFILE_URL, () => HttpResponse.json({ username: USER })),
			http.get(ARCHIVES_URL, () => HttpResponse.json({ message: "gone" }, { status: 404 }))
		);

		// WHEN the shell renders
		const testSubject = renderShell("/u/erik");

		// THEN the header falls back to the empty copy instead of crashing
		expect(await testSubject.findByText("No games found")).toBeInTheDocument();
		expect(testSubject.getByRole("button", { name: "Refresh" })).toBeEnabled();
	});

	it("names the month being synced while an older month still loads", async () => {
		// GIVEN two months where the older one is still in flight
		const older = deferred<Response>();
		server.use(
			profileWithTitle(),
			http.get(ARCHIVES_URL, () =>
				HttpResponse.json({ archives: [archiveUrl("2026-09"), archiveUrl("2026-10")] })
			),
			http.get(monthUrl("2026-10"), () => HttpResponse.json({ games: [rawGame("new")] })),
			http.get(monthUrl("2026-09"), () => older.promise)
		);

		// WHEN the newest month has landed and the next is loading
		const testSubject = renderShell("/u/erik");

		// THEN the header names the last synced month
		expect(await testSubject.findByText("Syncing 2026-10…")).toBeInTheDocument();
		expect(testSubject.getByRole("button", { name: "Refresh" })).toBeDisabled();

		// WHEN the older month arrives
		await act(async () => {
			older.resolve(HttpResponse.json({ games: [rawGame("old")] }));
		});

		// THEN both months are counted
		expect(await testSubject.findByText("2 games in the last 12 months")).toBeInTheDocument();
	});

	it("shows the page fallback while a lazy page loads", async () => {
		// GIVEN a page that suspends on its first render
		let release!: () => void;
		const gate = new Promise<void>((resolve) => {
			release = resolve;
		});
		const LazyPage = lazy(async () => {
			await gate;
			return { default: () => <p>lazy page</p> };
		});
		server.use(
			http.get(PROFILE_URL, () => HttpResponse.json({ username: USER })),
			http.get(ARCHIVES_URL, () => HttpResponse.json({ archives: [] }))
		);

		// WHEN the shell renders the suspended page
		const testSubject = renderShell("/u/erik", <LazyPage />);

		// THEN the placeholder fills the outlet instead
		expect(testSubject.container.querySelector(".animate-pulse")).not.toBeNull();
		expect(testSubject.queryByText("lazy page")).toBeNull();

		// WHEN the page resolves
		await act(async () => {
			release();
		});

		// THEN the page replaces the placeholder
		expect(await testSubject.findByText("lazy page")).toBeInTheDocument();
		expect(testSubject.container.querySelector(".animate-pulse")).toBeNull();
	});
});

describe("compare entry point", () => {
	it("sits next to refresh and opens the sheet", async () => {
		// GIVEN a synced player
		const user = userEvent.setup();
		const month = currentMonth();
		server.use(
			profileWithTitle(),
			http.get(ARCHIVES_URL, () => HttpResponse.json({ archives: [archiveUrl(month)] })),
			http.get(monthUrl(month), () => HttpResponse.json({ games: [] }))
		);
		const testSubject = renderShell("/u/erik");

		// THEN the button is there beside Refresh
		const compare = testSubject.getByRole("button", { name: /Compare/ });
		expect(compare).toBeInTheDocument();

		// WHEN it is pressed
		await user.click(compare);

		// THEN the sheet opens with the empty state
		expect(await testSubject.findByText("Nobody to compare with yet")).toBeInTheDocument();
	});
});
