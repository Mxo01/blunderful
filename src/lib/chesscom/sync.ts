import { currentMonthKey, fetchArchives, fetchMonth } from "./client";
import { toGames } from "./normalize";
import type { Game, RawGame } from "./types";
import { readCachedGames, writeCachedGames } from "@/lib/storage";

const REQUEST_GAP_MS = 300;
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

const sleep = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

export async function syncGames(username: string, options: SyncOptions = {}): Promise<SyncResult> {
	const { months = DEFAULT_MONTHS, force = false, onProgress, signal } = options;
	const months_ = await fetchArchives(username, signal);
	const selected = months_.slice(-months);
	const current = currentMonthKey();

	const collected: RawGame[] = [];
	let fromCache = 0;
	let fromNetwork = 0;

	// Newest first: the dashboard is useful before the whole history has landed.
	const newestFirst = [...selected].reverse();
	for (const [offset, month] of newestFirst.entries()) {
		const isCurrentMonth = month === current;
		const cached =
			force && isCurrentMonth ? null : readCachedGames(username, month, isCurrentMonth);

		if (cached) {
			collected.push(...cached);
			fromCache += 1;
		} else {
			if (fromNetwork > 0) await sleep(REQUEST_GAP_MS);
			const raw = await fetchMonth(username, month, signal);
			writeCachedGames(username, month, raw);
			collected.push(...raw);
			fromNetwork += 1;
		}

		onProgress?.({ done: offset + 1, total: selected.length, month });
	}

	const seen = new Set<string>();
	const unique = collected.filter((game) => {
		if (seen.has(game.uuid)) return false;
		seen.add(game.uuid);
		return true;
	});

	return { games: toGames(unique, username), fromCache, fromNetwork };
}
