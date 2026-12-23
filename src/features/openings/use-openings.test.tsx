import { act, renderHook, waitFor } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vite-plus/test";
import { loadOpenings } from "@/lib/openings/dataset";
import type { Opening, OpeningsDataset } from "@/lib/openings/types";
import { useOpenings } from "./use-openings";

vi.mock("@/lib/openings/dataset", () => ({ loadOpenings: vi.fn() }));

const GENERIC_LOAD_ERROR = "Could not load the openings dataset.";
const FAILURE_MESSAGE = "Failed to load openings: HTTP 503";
const NOT_AN_ERROR = "plain string failure";
const DATASET: OpeningsDataset = {
	version: 1,
	source: "test-source",
	license: "test-license",
	openings: []
};
const OPENING: Opening = {
	id: "sicilian-defense",
	eco: "B20",
	name: "Sicilian Defense",
	pgn: "1. e4 c5",
	uci: "e2e4 c7c5",
	epd: "test-epd"
};
const DATASET_WITH_OPENING: OpeningsDataset = { ...DATASET, openings: [OPENING] };

interface Deferred<T> {
	promise: Promise<T>;
	resolve: (value: T) => void;
	reject: (reason: unknown) => void;
}

function deferred<T>(): Deferred<T> {
	let resolve!: (value: T) => void;
	let reject!: (reason: unknown) => void;
	const promise = new Promise<T>((next, fail) => {
		resolve = next;
		reject = fail;
	});
	return { promise, resolve, reject };
}

const loadMock = () => vi.mocked(loadOpenings);

beforeEach(() => {
	loadMock().mockReset();
});

describe("useOpenings", () => {
	it("starts loading and exposes the dataset once it resolves", async () => {
		// GIVEN a pending dataset load
		const pending = deferred<OpeningsDataset>();
		loadMock().mockReturnValue(pending.promise);

		// WHEN the hook mounts
		const { result: testSubject } = renderHook(() => useOpenings());

		// THEN it starts in the loading state
		expect(testSubject.current.state).toEqual({ status: "loading" });

		// WHEN the dataset arrives
		await act(async () => {
			pending.resolve(DATASET_WITH_OPENING);
			await pending.promise;
		});

		// THEN the openings are ready and the retry handle is a function
		await waitFor(() => expect(testSubject.current.state.status).toBe("ready"));
		expect(testSubject.current.state).toEqual({
			status: "ready",
			openings: [OPENING]
		});
		expect(typeof testSubject.current.retry).toBe("function");
	});

	it.each([
		[new Error(FAILURE_MESSAGE), FAILURE_MESSAGE],
		[NOT_AN_ERROR, GENERIC_LOAD_ERROR]
	])("maps a rejection to the error state with its message", async (rejection, message) => {
		// GIVEN a failing dataset load
		loadMock().mockRejectedValue(rejection);

		// WHEN the hook mounts
		const { result: testSubject } = renderHook(() => useOpenings());

		// THEN the error state carries the expected message
		await waitFor(() => expect(testSubject.current.state).toEqual({ status: "error", message }));
	});

	it("returns to loading on retry and recovers on the next attempt", async () => {
		// GIVEN a first attempt that fails and a second one that succeeds
		const second = deferred<OpeningsDataset>();
		loadMock()
			.mockRejectedValueOnce(new Error(FAILURE_MESSAGE))
			.mockReturnValueOnce(second.promise);
		const { result: testSubject } = renderHook(() => useOpenings());
		await waitFor(() => expect(testSubject.current.state.status).toBe("error"));

		// WHEN retry is invoked
		act(() => testSubject.current.retry());

		// THEN the state returns to loading and a second attempt starts
		expect(testSubject.current.state).toEqual({ status: "loading" });
		expect(loadMock()).toHaveBeenCalledTimes(2);

		// WHEN the second attempt resolves
		await act(async () => {
			second.resolve(DATASET_WITH_OPENING);
			await second.promise;
		});

		// THEN the hook recovers to the ready state
		await waitFor(() => expect(testSubject.current.state.status).toBe("ready"));
		expect(testSubject.current.state).toEqual({
			status: "ready",
			openings: [OPENING]
		});
	});

	it("ignores a late resolution after unmount", async () => {
		// GIVEN a pending load and a consumer that unmounts first
		const pending = deferred<OpeningsDataset>();
		loadMock().mockReturnValue(pending.promise);
		const { result: testSubject, unmount } = renderHook(() => useOpenings());
		unmount();

		// WHEN the dataset resolves afterward
		await act(async () => {
			pending.resolve(DATASET_WITH_OPENING);
			await pending.promise;
		});

		// THEN the detached hook never leaves the loading state
		expect(testSubject.current.state).toEqual({ status: "loading" });
	});

	it("ignores a late rejection after unmount", async () => {
		// GIVEN a pending load and a consumer that unmounts first
		const pending = deferred<OpeningsDataset>();
		loadMock().mockReturnValue(pending.promise);
		const { result: testSubject, unmount } = renderHook(() => useOpenings());
		unmount();

		// WHEN the load rejects afterward
		await act(async () => {
			pending.reject(new Error(FAILURE_MESSAGE));
			await pending.promise.catch(() => undefined);
		});

		// THEN the detached hook never enters the error state
		expect(testSubject.current.state).toEqual({ status: "loading" });
	});
});
