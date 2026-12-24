import { ChessComError, currentMonthKey, fetchArchives, fetchMonth } from "./client";
import { toGames } from "./normalize";
import type { Game, RawGame } from "./types";
import { readAllCachedGames, readCachedGames, writeCachedGames } from "@/lib/storage";

const REQUEST_GAP_MS = 300;
const MAX_CONCURRENT_REQUESTS = 3;
const DEFAULT_MONTHS = 12;

export interface SyncProgress {
	done: number;
	total: number;
	month: string;
}

export interface SyncResult {
	games: Game[];
	fromCache: number;
	fromNetwork: number;
}

interface SyncOptions {
	months?: number;
	force?: boolean;
	onProgress?: (progress: SyncProgress) => void;
	signal?: AbortSignal;
}

function sleep(ms: number, signal?: AbortSignal) {
	if (signal?.aborted) return Promise.reject(signal.reason);

	return new Promise<void>((resolve, reject) => {
		const timer = setTimeout(() => {
			signal?.removeEventListener("abort", onAbort);
			resolve();
		}, ms);
		const onAbort = () => {
			clearTimeout(timer);
			reject(signal?.reason);
		};
		signal?.addEventListener("abort", onAbort, { once: true });
	});
}

function raceAbort<T>(promise: Promise<T>, signal: AbortSignal): Promise<T> {
	return new Promise<T>((resolve, reject) => {
		const onAbort = () => reject(signal.reason);
		signal.addEventListener("abort", onAbort, { once: true });
		void promise.then((value) => {
			signal.removeEventListener("abort", onAbort);
			resolve(value);
		});
	});
}

/**
 * Serializes request starts with at least `gapMs` between them, while letting
 * the requests themselves overlap: spacing stays intact and latency hides
 * behind the gap.
 */
function createRequestGate(gapMs: number) {
	let queue: Promise<void> = Promise.resolve();
	let lastStartedAt = 0;

	async function acquire(signal: AbortSignal) {
		const previous = queue;
		let release!: () => void;
		const slot = new Promise<void>((resolve) => {
			release = resolve;
		});
		queue = previous.then(() => slot);

		try {
			await raceAbort(previous, signal);
			const delay = Math.max(0, lastStartedAt + gapMs - Date.now());
			if (delay > 0) await sleep(delay, signal);
			if (signal?.aborted) throw signal.reason;
			lastStartedAt = Date.now();
		} finally {
			release();
		}
	}

	return { acquire };
}

function buildResult(
	rawGames: RawGame[],
	username: string,
	fromCache: number,
	fromNetwork: number
): SyncResult {
	const seen = new Set<string>();
	const unique = rawGames.filter((game) => {
		if (seen.has(game.uuid)) return false;
		seen.add(game.uuid);
		return true;
	});
	return { games: toGames(unique, username), fromCache, fromNetwork };
}

function isAbort(error: unknown, signal?: AbortSignal) {
	return signal?.aborted === true || (error instanceof Error && error.name === "AbortError");
}

export async function syncGames(username: string, options: SyncOptions = {}): Promise<SyncResult> {
	const { months = DEFAULT_MONTHS, force = false, onProgress, signal } = options;

	let months_: string[];
	try {
		months_ = await fetchArchives(username, signal);
	} catch (error) {
		if (error instanceof ChessComError || isAbort(error, signal)) throw error;
		// Offline: the archive list is unavailable, so serve the cached history for this player.
		const cached = readAllCachedGames(username).slice(-months);
		if (cached.length === 0) throw error;
		return buildResult(
			cached.flatMap((entry) => entry.games),
			username,
			cached.length,
			0
		);
	}
	if (signal?.aborted) throw signal.reason;
	const selected = months_.slice(-months);
	const current = currentMonthKey();

	// Newest first: the dashboard is useful before the whole history has landed.
	const newestFirst = [...selected].reverse();
	const results: (RawGame[] | null)[] = newestFirst.map(() => null);
	const pending: { index: number; month: string }[] = [];
	let fromCache = 0;
	let fromNetwork = 0;
	let nextProgress = 0;

	// Progress only advances in newest-first order, never on out-of-order completion.
	const advanceProgress = () => {
		while (nextProgress < newestFirst.length && results[nextProgress] !== null) {
			const month = newestFirst[nextProgress];
			if (month === undefined) break;
			onProgress?.({
				done: nextProgress + 1,
				total: newestFirst.length,
				month
			});
			nextProgress += 1;
		}
	};

	for (const [index, month] of newestFirst.entries()) {
		const isCurrentMonth = month === current;
		const cached =
			force && isCurrentMonth ? null : readCachedGames(username, month, isCurrentMonth);

		if (cached) {
			results[index] = cached;
			fromCache += 1;
		} else {
			pending.push({ index, month });
		}
	}
	advanceProgress();

	const controller = new AbortController();
	const poolSignal = controller.signal;
	const forwardAbort = () => controller.abort(signal?.reason);
	signal?.addEventListener("abort", forwardAbort, { once: true });

	try {
		if (pending.length > 0) {
			const gate = createRequestGate(REQUEST_GAP_MS);
			let cursor = 0;
			let activeWorkers = 0;

			const worker = async () => {
				activeWorkers += 1;
				try {
					while (cursor < pending.length) {
						if (poolSignal.aborted) throw poolSignal.reason;
						const job = pending[cursor]!;
						cursor += 1;
						await gate.acquire(poolSignal);
						if (poolSignal.aborted) throw poolSignal.reason;
						const raw = await fetchMonth(username, job.month, poolSignal);
						writeCachedGames(username, job.month, raw);
						results[job.index] = raw;
						fromNetwork += 1;
						advanceProgress();
					}
				} finally {
					activeWorkers -= 1;
				}
			};

			const workers = Array.from(
				{ length: Math.min(MAX_CONCURRENT_REQUESTS, pending.length) },
				() => worker()
			);
			try {
				await Promise.all(workers);
			} catch (error) {
				// Aborting after the last worker exited closes an already-settled response stream.
				if (activeWorkers > 0) controller.abort(error);
				throw error;
			}
		}

		const collected: RawGame[] = [];
		for (const games of results) if (games) collected.push(...games);

		return buildResult(collected, username, fromCache, fromNetwork);
	} finally {
		signal?.removeEventListener("abort", forwardAbort);
	}
}
