import { act, renderHook, waitFor } from "@testing-library/react";
import { HttpResponse, http } from "msw";
import { describe, expect, it } from "vite-plus/test";
import type { RawGame } from "@/lib/chesscom/types";
import { server } from "@/test/server";
import { useGamesSync } from "./use-games";

const BASE = "http://localhost:3000/chesscom";
const USER = "erik";
const MONTHS = 12;
const ARCHIVES = `${BASE}/player/${USER}/games/archives`;

const monthUrl = (month: string) => `${BASE}/player/${USER}/games/${month.replace("-", "/")}`;
const archiveUrl = (month: string) =>
	`https://api.chess.com/pub/player/${USER}/games/${month.replace("-", "/")}`;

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

const renderGames = () => renderHook(() => useGamesSync(USER, MONTHS));

describe("useGamesSync", () => {
	it("loads the newest month first and reports progress", async () => {
		// GIVEN a player with two months, the older one still in flight
		const older = deferred<Response>();
		server.use(
			http.get(ARCHIVES, () =>
				HttpResponse.json({ archives: [archiveUrl("2026-09"), archiveUrl("2026-10")] })
			),
			http.get(monthUrl("2026-10"), () => HttpResponse.json({ games: [rawGame("newer")] })),
			http.get(monthUrl("2026-09"), () => older.promise)
		);

		// WHEN the hook mounts
		const { result: testSubject } = renderGames();

		// THEN the newest month is reported as progress while loading continues
		await waitFor(() =>
			expect(testSubject.current.progress).toEqual({ done: 1, total: 2, month: "2026-10" })
		);
		expect(testSubject.current.status).toBe("loading");

		// WHEN the older month answers
		await act(async () => {
			older.resolve(HttpResponse.json({ games: [rawGame("older")] }));
		});

		// THEN both games are kept and progress is cleared
		await waitFor(() => expect(testSubject.current.status).toBe("ready"));
		expect(testSubject.current.games.map((game) => game.id).sort()).toEqual(["newer", "older"]);
		expect(testSubject.current.error).toBeNull();
		expect(testSubject.current.progress).toBeNull();
	});

	it("maps a chess.com rejection to its message", async () => {
		// GIVEN a username chess.com does not know
		server.use(
			http.get(ARCHIVES, () => HttpResponse.json({ message: "not found" }, { status: 404 }))
		);

		// WHEN the hook mounts
		const { result: testSubject } = renderGames();

		// THEN the error is the domain message and no games were produced
		await waitFor(() => expect(testSubject.current.status).toBe("error"));
		expect(testSubject.current.error).toBe("No player with that username on chess.com.");
		expect(testSubject.current.games).toEqual([]);
		expect(testSubject.current.progress).toBeNull();
	});

	it("maps an unexpected payload to the generic message", async () => {
		// GIVEN a proxy answering with something that is not JSON
		server.use(http.get(ARCHIVES, () => HttpResponse.text("not json")));

		// WHEN the hook mounts
		const { result: testSubject } = renderGames();

		// THEN the generic message is shown
		await waitFor(() => expect(testSubject.current.status).toBe("error"));
		expect(testSubject.current.error).toBe("Something went wrong while talking to chess.com.");
	});

	it("maps a network failure to the generic message", async () => {
		// GIVEN a proxy that drops the connection
		server.use(http.get(ARCHIVES, () => HttpResponse.error()));

		// WHEN the hook mounts
		const { result: testSubject } = renderGames();

		// THEN the generic message is shown
		await waitFor(() => expect(testSubject.current.status).toBe("error"));
		expect(testSubject.current.error).toBe("Something went wrong while talking to chess.com.");
	});

	it.each([
		[429, "chess.com is rate limiting us. Try again in a minute."],
		[500, "chess.com is having a bad day. Try again in a minute."]
	])("retries a %i reply and reports it", async (status, message) => {
		// GIVEN a proxy that keeps answering with the same failure
		let calls = 0;
		server.use(
			http.get(ARCHIVES, () => {
				calls += 1;
				return HttpResponse.json({ message: "later" }, { status });
			})
		);

		// WHEN the hook mounts
		const { result: testSubject } = renderGames();

		// THEN chess.com is tried three times before the message is shown
		await waitFor(() => expect(testSubject.current.status).toBe("error"), { timeout: 5000 });
		expect(calls).toBe(3);
		expect(testSubject.current.error).toBe(message);
	});

	it("maps an abort to the cancelled message", async () => {
		// GIVEN a request that never answers
		let signal: AbortSignal | undefined;
		server.use(
			http.get(ARCHIVES, ({ request }) => {
				signal = request.signal;
				return new Promise<Response>(() => {});
			})
		);
		const { result: testSubject, unmount } = renderGames();
		await waitFor(() => expect(signal).toBeDefined());

		// WHEN the consumer goes away mid-request
		unmount();

		// THEN the request is aborted and the aborted run never lands as an error
		expect(signal?.aborted).toBe(true);
		await act(async () => {});
		expect(testSubject.current.status).toBe("loading");
	});

	it("ignores a stale response when a refresh started first", async () => {
		// GIVEN a first run still waiting on the current month
		const first = deferred<Response>();
		const second = deferred<Response>();
		const slots = [first, second];
		let calls = 0;
		const month = currentMonth();
		server.use(
			http.get(ARCHIVES, () => HttpResponse.json({ archives: [archiveUrl(month)] })),
			http.get(monthUrl(month), () => {
				const slot = slots[calls];
				calls += 1;
				return slot ? slot.promise : HttpResponse.json({ games: [] });
			})
		);
		const { result: testSubject } = renderGames();
		await waitFor(() => expect(calls).toBe(1));

		// WHEN a forced refresh starts a second run
		act(() => testSubject.current.refresh(true));
		await waitFor(() => expect(calls).toBe(2));

		// THEN the second answer wins
		await act(async () => {
			second.resolve(HttpResponse.json({ games: [rawGame("fresh")] }));
		});
		await waitFor(() => expect(testSubject.current.status).toBe("ready"));
		expect(testSubject.current.games.map((game) => game.id)).toEqual(["fresh"]);

		// AND the late first answer is discarded
		await act(async () => {
			first.resolve(HttpResponse.json({ games: [rawGame("stale")] }));
		});
		await act(async () => {});
		expect(testSubject.current.games.map((game) => game.id)).toEqual(["fresh"]);
		expect(testSubject.current.status).toBe("ready");
		expect(testSubject.current.progress).toBeNull();
	});

	it("ignores a stale failure when a refresh started first", async () => {
		// GIVEN a first run still waiting on the current month
		const first = deferred<Response>();
		const second = deferred<Response>();
		const slots = [first, second];
		let calls = 0;
		const month = currentMonth();
		server.use(
			http.get(ARCHIVES, () => HttpResponse.json({ archives: [archiveUrl(month)] })),
			http.get(monthUrl(month), () => {
				const slot = slots[calls];
				calls += 1;
				return slot ? slot.promise : HttpResponse.json({ games: [] });
			})
		);
		const { result: testSubject } = renderGames();
		await waitFor(() => expect(calls).toBe(1));

		// WHEN a forced refresh starts a second run and that run succeeds
		act(() => testSubject.current.refresh(true));
		await waitFor(() => expect(calls).toBe(2));
		await act(async () => {
			second.resolve(HttpResponse.json({ games: [rawGame("fresh")] }));
		});
		await waitFor(() => expect(testSubject.current.status).toBe("ready"));

		// THEN the late failure of the first run changes nothing
		await act(async () => {
			first.resolve(HttpResponse.json({ message: "gone" }, { status: 404 }));
		});
		await act(async () => {});
		expect(testSubject.current.status).toBe("ready");
		expect(testSubject.current.error).toBeNull();
	});

	it("refetches the current month only when forced", async () => {
		// GIVEN a cached current month
		const forced = deferred<Response>();
		const month = currentMonth();
		let calls = 0;
		server.use(
			http.get(ARCHIVES, () => HttpResponse.json({ archives: [archiveUrl(month)] })),
			http.get(monthUrl(month), () => {
				calls += 1;
				if (calls === 2) return forced.promise;
				return HttpResponse.json({ games: [rawGame(`game-${calls}`)] });
			})
		);
		const { result: testSubject } = renderGames();
		await waitFor(() => expect(testSubject.current.status).toBe("ready"));
		expect(calls).toBe(1);

		// WHEN the visitor forces a refresh
		act(() => testSubject.current.refresh(true));

		// THEN the button is busy while the month is refetched
		await waitFor(() => expect(calls).toBe(2));
		expect(testSubject.current.refreshing).toBe(true);
		await act(async () => {
			forced.resolve(HttpResponse.json({ games: [rawGame("forced")] }));
		});
		await waitFor(() => expect(testSubject.current.refreshing).toBe(false));
		expect(testSubject.current.games.map((game) => game.id)).toEqual(["forced"]);

		// WHEN a soft refresh is asked for
		await act(async () => {
			testSubject.current.refresh(false);
		});
		await waitFor(() => expect(testSubject.current.refreshing).toBe(false));

		// THEN the cache is used and no request is made
		expect(calls).toBe(2);

		// WHEN the refresh is called without an argument
		await act(async () => {
			testSubject.current.refresh();
		});
		await waitFor(() => expect(testSubject.current.refreshing).toBe(false));

		// THEN it forces a refetch like a hard refresh
		expect(calls).toBe(3);
		expect(testSubject.current.games.map((game) => game.id)).toEqual(["game-3"]);
	});
});
