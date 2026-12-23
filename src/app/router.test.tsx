import { act, render } from "@testing-library/react";
import { HttpResponse, http } from "msw";
import { RouterProvider } from "react-router";
import { describe, expect, it, vi } from "vite-plus/test";
import { server } from "@/test/server";
import { router } from "./router";

vi.mock("@/features/landing/page", () => ({ LandingPage: () => <p>landing stub</p> }));
vi.mock("@/features/dashboard/page", () => ({ OverviewPage: () => <p>overview stub</p> }));
vi.mock("@/features/history/page", () => ({ HistoryPage: () => <p>history stub</p> }));
vi.mock("@/features/learn/list-page", () => ({ LearnListPage: () => <p>learn list stub</p> }));
vi.mock("@/features/learn/pieces-page", () => ({ PiecesPage: () => <p>pieces stub</p> }));
vi.mock("@/features/learn/player-page", () => ({
	LearnPlayerPage: () => <p>learn player stub</p>
}));

const LEARN_LIST_STUB = "learn list stub";
const PIECES_STUB = "pieces stub";
const LEARN_PLAYER_STUB = "learn player stub";
const LEARN_LIST_ROUTE = "/learn";
const PIECES_ROUTE = "/learn/pieces";
const LESSON_ROUTE = "/learn/first-game";
const SECTIONS_NAV_LABEL = "Sections";

const PROFILE_URL = "http://localhost:3000/chesscom/player/erik";
const ARCHIVES_URL = "http://localhost:3000/chesscom/player/erik/games/archives";

function servePlayer() {
	server.use(
		http.get(PROFILE_URL, () => HttpResponse.json({ username: "erik" })),
		http.get(ARCHIVES_URL, () => HttpResponse.json({ archives: [] }))
	);
}

describe("router", () => {
	it("serves the landing page at the root", async () => {
		// GIVEN the app URL at the root
		await act(async () => {
			await router.navigate("/");
		});

		// WHEN the router renders
		const testSubject = render(<RouterProvider router={router} />);

		// THEN the landing page is the route element
		expect(await testSubject.findByText("landing stub")).toBeInTheDocument();
	});

	it("lazily renders the overview under a player URL", async () => {
		// GIVEN a player URL
		servePlayer();
		await act(async () => {
			await router.navigate("/u/erik");
		});

		// WHEN the router renders
		const testSubject = render(<RouterProvider router={router} />);

		// THEN the shell wraps the lazily loaded overview
		expect(await testSubject.findByText("overview stub")).toBeInTheDocument();
		expect(testSubject.getByRole("heading", { level: 1, name: "erik" })).toBeInTheDocument();
	});

	it("lazily renders the history on the games URL", async () => {
		// GIVEN the games URL of a player
		servePlayer();
		await act(async () => {
			await router.navigate("/u/erik/games");
		});

		// WHEN the router renders
		const testSubject = render(<RouterProvider router={router} />);

		// THEN the lazily loaded history page is shown
		expect(await testSubject.findByText("history stub")).toBeInTheDocument();
	});

	it("lazily renders the learn list on the learn URL", async () => {
		// GIVEN the learn URL
		await act(async () => {
			await router.navigate(LEARN_LIST_ROUTE);
		});

		// WHEN the router renders
		const testSubject = render(<RouterProvider router={router} />);

		// THEN the lazily loaded learn list is shown
		expect(await testSubject.findByText(LEARN_LIST_STUB)).toBeInTheDocument();
	});

	it("lazily renders the pieces page on the pieces URL", async () => {
		// GIVEN the pieces URL
		await act(async () => {
			await router.navigate(PIECES_ROUTE);
		});

		// WHEN the router renders
		const testSubject = render(<RouterProvider router={router} />);

		// THEN the lazily loaded pieces page is shown
		expect(await testSubject.findByText(PIECES_STUB)).toBeInTheDocument();
	});

	it("lazily renders the player on a lesson URL", async () => {
		// GIVEN a lesson URL
		await act(async () => {
			await router.navigate(LESSON_ROUTE);
		});

		// WHEN the router renders
		const testSubject = render(<RouterProvider router={router} />);

		// THEN the lazily loaded player is shown
		expect(await testSubject.findByText(LEARN_PLAYER_STUB)).toBeInTheDocument();
	});

	it("redirects an unknown path to the landing page", async () => {
		// GIVEN a path that matches no route
		await act(async () => {
			await router.navigate("/does-not-exist");
		});

		// WHEN the router renders
		const testSubject = render(<RouterProvider router={router} />);

		// THEN it lands on the root without the player shell
		expect(await testSubject.findByText("landing stub")).toBeInTheDocument();
		expect(router.state.location.pathname).toBe("/");
		expect(testSubject.queryByRole("navigation", { name: SECTIONS_NAV_LABEL })).toBeNull();
	});
});
