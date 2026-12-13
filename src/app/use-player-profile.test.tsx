import { act, renderHook, waitFor } from "@testing-library/react";
import { HttpResponse, http } from "msw";
import { describe, expect, it, vi } from "vite-plus/test";
import { server } from "@/test/server";
import { usePlayerProfile } from "./use-player-profile";

const PROFILE_URL = "http://localhost:3000/chesscom/player/erik";

const renderProfile = () => renderHook(() => usePlayerProfile("erik"));

describe("usePlayerProfile", () => {
	it("asks chess.com nothing while no handle is chosen", () => {
		// GIVEN an empty handle, as before a comparison is picked
		const { result: testSubject } = renderHook(() => usePlayerProfile(""));

		// THEN no lookup is attempted and the placeholder stays
		expect(testSubject.current).toBeNull();
	});

	it("exposes the profile once chess.com answers", async () => {
		// GIVEN a public account with a title and an avatar
		server.use(
			http.get(PROFILE_URL, () =>
				HttpResponse.json({
					username: "erik",
					name: "Erik Allebest",
					title: "GM",
					avatar: "https://images.chesscomfiles.com/avatar.png"
				})
			)
		);

		// WHEN the hook mounts
		const { result: testSubject } = renderProfile();
		expect(testSubject.current).toBeNull();

		// THEN the normalised profile is returned
		await waitFor(() => expect(testSubject.current?.title).toBe("GM"));
		expect(testSubject.current).toEqual({
			username: "erik",
			name: "Erik Allebest",
			title: "GM",
			avatar: "https://images.chesscomfiles.com/avatar.png"
		});
	});

	it("keeps the placeholder when chess.com rejects the lookup", async () => {
		// GIVEN a username chess.com does not know
		server.use(
			http.get(PROFILE_URL, () => HttpResponse.json({ message: "gone" }, { status: 404 }))
		);

		// WHEN the hook mounts and the lookup fails
		const { result: testSubject } = renderProfile();
		await act(async () => {
			await new Promise((resolve) => setTimeout(resolve, 10));
		});

		// THEN the profile stays empty so the header keeps its placeholder
		expect(testSubject.current).toBeNull();
	});

	it("drops the answer when the consumer unmounts mid-request", async () => {
		// GIVEN a request that has not answered yet
		let signal: AbortSignal | undefined;
		server.use(
			http.get(PROFILE_URL, ({ request }) => {
				signal = request.signal;
				return new Promise<Response>(() => {});
			})
		);
		const { result: testSubject, unmount } = renderProfile();
		await waitFor(() => expect(signal).toBeDefined());

		// WHEN the consumer unmounts
		unmount();

		// THEN the request is aborted and no profile is set afterwards
		expect(signal?.aborted).toBe(true);
		await act(async () => {});
		expect(testSubject.current).toBeNull();
	});

	it("ignores an answer that lands after unmount", async () => {
		// GIVEN a transport that ignores the abort signal and answers anyway
		let settle!: (response: Response) => void;
		const transport = new Promise<Response>((resolve) => {
			settle = resolve;
		});
		vi.spyOn(globalThis, "fetch").mockReturnValue(transport);
		const { result: testSubject, unmount } = renderProfile();

		// WHEN the consumer unmounts before the answer arrives
		unmount();

		// THEN the late answer is discarded
		await act(async () => {
			settle(new Response(JSON.stringify({ username: "erik" }), { status: 200 }));
		});
		expect(testSubject.current).toBeNull();
	});
});
